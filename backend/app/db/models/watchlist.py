from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from app.core.database import Base


class WatchlistSymbol(Base):
    __tablename__ = "watchlist"

    id = Column(Integer, primary_key=True)
    symbol = Column(String(20), unique=True, nullable=False)
    added_at = Column(DateTime, default=datetime.utcnow)
