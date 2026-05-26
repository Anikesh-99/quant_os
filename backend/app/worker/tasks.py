import io
import asyncio
import logging
import pymupdf

from app.worker.celery_app import celery
from app.worker.arxiv_fetcher import fetch_recent_papers, download_pdf
from app.worker.relevance_filter import check_relevance
from app.worker.news_fetcher import fetch_news
from app.core.database import SessionLocal
from app.db.models.paper import Paper
from app.db.models.chunk import PaperChunk
from app.db.models.news import NewsArticle
from app.db.models.watchlist import WatchlistSymbol
from app.ai.rag.chunking import chunk_text
from app.ai.rag.embeddings import create_embedding
from app.services.signal_service import compute_signals, seed_watchlist

logger = logging.getLogger(__name__)


@celery.task(bind=True, max_retries=3, default_retry_delay=60)
def ingest_arxiv_papers(self, max_results: int = 50):
    """Fetch recent arXiv q-fin papers, filter for relevance, and ingest into the vector store."""
    db = SessionLocal()
    ingested = 0
    skipped = 0

    try:
        papers = fetch_recent_papers(max_results=max_results)
        logger.info("Fetched %d papers from arXiv", len(papers))

        for paper in papers:
            # Skip if already in the database
            exists = db.query(Paper).filter_by(file_path=f"arxiv:{paper.arxiv_id}").first()
            if exists:
                logger.debug("SKIP (duplicate)  | %s", paper.title)
                continue

            # Pre-filter with Claude Haiku before downloading the PDF
            result = check_relevance(paper.title, paper.summary)
            if not result.relevant:
                logger.info("SKIP (irrelevant) | %s | %s", paper.title, result.reason)
                skipped += 1
                continue

            logger.info("ACCEPT            | %s | %s", paper.title, result.reason)

            try:
                pdf_bytes = download_pdf(paper.pdf_url)
            except Exception as exc:
                logger.warning("Failed to download %s: %s", paper.arxiv_id, exc)
                continue

            # Extract text from PDF
            doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
            text = "\n".join(page.get_text() for page in doc)
            doc.close()

            if not text.strip():
                logger.warning("SKIP (empty PDF) | %s", paper.title)
                continue

            # Persist the paper record
            db_paper = Paper(
                title=paper.title,
                authors=paper.authors,
                summary=paper.summary,
                file_path=f"arxiv:{paper.arxiv_id}",
            )
            db.add(db_paper)
            db.commit()
            db.refresh(db_paper)

            # Chunk, embed, and store — run async embedding in a sync context
            chunks = chunk_text(text)
            for chunk in chunks:
                embedding = asyncio.run(create_embedding(chunk))
                db.add(PaperChunk(
                    paper_id=db_paper.id,
                    content=chunk,
                    embedding=embedding,
                ))

            db.commit()
            ingested += 1
            logger.info("INGESTED          | %s (%d chunks)", paper.title, len(chunks))

    except Exception as exc:
        db.rollback()
        raise self.retry(exc=exc)
    finally:
        db.close()

    logger.info("Run complete — ingested: %d, skipped: %d", ingested, skipped)
    return {"ingested": ingested, "skipped": skipped}


@celery.task(bind=True, max_retries=3, default_retry_delay=60)
def ingest_news_task(self):
    """Fetch RSS news, embed, and store in the knowledge base."""
    from datetime import date
    from app.services.news_service import ingest_today_news_sync

    db = SessionLocal()
    try:
        count = ingest_today_news_sync(db)
        logger.info("News ingest complete — %d new articles", count)
        return {"ingested": count}
    except Exception as exc:
        db.rollback()
        raise self.retry(exc=exc)
    finally:
        db.close()


@celery.task(bind=True, max_retries=3, default_retry_delay=60)
def compute_signals_task(self):
    """Compute daily MA signals for all watchlist symbols."""
    db = SessionLocal()
    try:
        seed_watchlist(db)
        results = compute_signals(db)
        logger.info("Signals computed for %d symbols", len(results))
        return {"computed": len(results)}
    except Exception as exc:
        db.rollback()
        raise self.retry(exc=exc)
    finally:
        db.close()
