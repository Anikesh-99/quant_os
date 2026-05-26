from sqlalchemy import Column, Integer, String, Float, Date, DateTime, UniqueConstraint
from datetime import datetime
from app.core.database import Base


class Signal(Base):
    __tablename__ = "signals"

    id = Column(Integer, primary_key=True)
    symbol = Column(String(20), nullable=False, index=True)
    date = Column(Date, nullable=False)
    signal = Column(String(10))  # "long" or "flat"
    close_price = Column(Float)
    fast_ma = Column(Float)
    slow_ma = Column(Float)
    computed_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (UniqueConstraint("symbol", "date", name="uq_signal_symbol_date"),)
