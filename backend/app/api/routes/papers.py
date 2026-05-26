from fastapi import APIRouter, UploadFile, File, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.db.models.paper import Paper
from app.db.models.chunk import PaperChunk
from app.services.paper_service import upload_paper
from app.db.schemas.paper import PaperResponse


router = APIRouter(prefix="/papers", tags=["papers"])


@router.get("/")
def list_papers(db: Session = Depends(get_db)):
    papers = (
        db.query(Paper)
        .filter(~Paper.file_path.like("news:%"))
        .order_by(Paper.created_at.desc())
        .all()
    )
    counts = dict(
        db.query(PaperChunk.paper_id, func.count(PaperChunk.id))
        .filter(PaperChunk.paper_id.in_([p.id for p in papers]))
        .group_by(PaperChunk.paper_id)
        .all()
    )
    return [
        {
            "id": p.id,
            "title": p.title,
            "authors": p.authors,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "chunk_count": counts.get(p.id, 0),
        }
        for p in papers
    ]


@router.post("/upload", response_model=PaperResponse)
async def upload_pdf(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    return await upload_paper(db, file)