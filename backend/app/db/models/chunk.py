from sqlalchemy import Column, Integer, ForeignKey, Text
from pgvector.sqlalchemy import Vector
from app.core.database import Base


class PaperChunk(Base):
    __tablename__ = "paper_chunks"

    id = Column(Integer, primary_key=True)
    paper_id = Column(Integer, ForeignKey("papers.id"))
    content = Column(Text)
    embedding = Column(Vector(384))