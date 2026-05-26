from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.news_service import ingest_today_news, get_today_news

router = APIRouter(prefix="/news", tags=["news"])


@router.get("/today")
def today(db: Session = Depends(get_db)):
    articles = get_today_news(db)
    return [
        {
            "id": a.id,
            "title": a.title,
            "url": a.url,
            "source": a.source,
            "summary": a.summary,
            "published_at": a.published_at.isoformat() if a.published_at else None,
        }
        for a in articles
    ]


@router.post("/refresh")
async def refresh(db: Session = Depends(get_db)):
    count = await ingest_today_news(db)
    return {"ingested": count}
