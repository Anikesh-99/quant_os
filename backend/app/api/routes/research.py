from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.database import get_db
from app.services.research_service import query_research


router = APIRouter(prefix="/research", tags=["research"])


class ResearchRequest(BaseModel):
    question: str

@router.post("/query")
async def query(
    request: ResearchRequest,
    db: Session = Depends(get_db),
):
    return await query_research(
        db=db,
        question=request.question,
    )