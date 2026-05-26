import asyncio
import logging
from datetime import datetime, date

from sqlalchemy.orm import Session

from app.db.models.news import NewsArticle
from app.db.models.paper import Paper
from app.db.models.chunk import PaperChunk
from app.worker.news_fetcher import fetch_news
from app.ai.rag.chunking import chunk_text
from app.ai.rag.embeddings import create_embedding

logger = logging.getLogger(__name__)


def _get_or_create_daily_paper(db: Session) -> Paper:
    title = f"Daily Market News — {date.today().isoformat()}"
    paper = db.query(Paper).filter_by(title=title).first()
    if not paper:
        paper = Paper(title=title, file_path=f"news:{date.today().isoformat()}")
        db.add(paper)
        db.commit()
        db.refresh(paper)
    return paper


async def ingest_today_news(db: Session) -> int:
    items = fetch_news()
    if not items:
        return 0

    paper = _get_or_create_daily_paper(db)
    ingested = 0

    for item in items:
        if db.query(NewsArticle).filter_by(url=item.url).first():
            continue

        article = NewsArticle(
            title=item.title,
            url=item.url,
            source=item.source,
            summary=item.summary,
            published_at=item.published_at,
        )
        db.add(article)

        chunk_content = f"[{item.source}] {item.title}\n{item.summary}"
        embedding = await create_embedding(chunk_content)
        db.add(PaperChunk(
            paper_id=paper.id,
            content=chunk_content,
            embedding=embedding,
        ))

        ingested += 1

    if ingested:
        db.commit()

    logger.info("Ingested %d news articles", ingested)
    return ingested


def ingest_today_news_sync(db: Session) -> int:
    return asyncio.run(ingest_today_news(db))


def get_today_news(db: Session) -> list[NewsArticle]:
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    return (
        db.query(NewsArticle)
        .filter(NewsArticle.fetched_at >= today_start)
        .order_by(NewsArticle.published_at.desc())
        .all()
    )
