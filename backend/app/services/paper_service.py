from pathlib import Path
import pymupdf
from sqlalchemy.orm import Session

from app.db.models.paper import Paper
from app.db.models.chunk import PaperChunk
from app.ai.rag.chunking import chunk_text
from app.ai.rag.embeddings import create_embedding


UPLOAD_DIR = "uploads"


async def upload_paper(db: Session, file):
    Path(UPLOAD_DIR).mkdir(exist_ok=True)

    file_path = f"{UPLOAD_DIR}/{file.filename}"

    with open(file_path, "wb") as f:
        f.write(await file.read())

    doc = pymupdf.open(file_path)
    text = "\n".join(page.get_text() for page in doc)
    doc.close()

    paper = Paper(
        title=file.filename,
        file_path=file_path,
    )

    db.add(paper)
    db.commit()
    db.refresh(paper)

    chunks = chunk_text(text)

    for chunk in chunks:
        embedding = await create_embedding(chunk)

        db_chunk = PaperChunk(
            paper_id=paper.id,
            content=chunk,
            embedding=embedding,
        )

        db.add(db_chunk)

    db.commit()

    return paper