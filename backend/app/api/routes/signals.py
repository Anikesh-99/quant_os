from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.db.models.watchlist import WatchlistSymbol
from app.services.signal_service import (
    compute_signals,
    get_current_signals,
    get_signal_history,
    seed_watchlist,
)

router = APIRouter(prefix="/signals", tags=["signals"])


class AddSymbolRequest(BaseModel):
    symbol: str


@router.get("/")
def get_signals(db: Session = Depends(get_db)):
    seed_watchlist(db)
    return get_current_signals(db)


@router.post("/refresh")
def refresh(db: Session = Depends(get_db)):
    return compute_signals(db)


@router.get("/history/{symbol}")
def history(symbol: str, db: Session = Depends(get_db)):
    return get_signal_history(db, symbol.upper())


@router.get("/watchlist")
def get_watchlist(db: Session = Depends(get_db)):
    return [r.symbol for r in db.query(WatchlistSymbol).order_by(WatchlistSymbol.symbol).all()]


@router.post("/watchlist")
def add_symbol(req: AddSymbolRequest, db: Session = Depends(get_db)):
    symbol = req.symbol.strip().upper()
    if not db.query(WatchlistSymbol).filter_by(symbol=symbol).first():
        db.add(WatchlistSymbol(symbol=symbol))
        db.commit()
    return {"symbol": symbol}


@router.delete("/watchlist/{symbol}")
def remove_symbol(symbol: str, db: Session = Depends(get_db)):
    db.query(WatchlistSymbol).filter_by(symbol=symbol.upper()).delete()
    db.commit()
    return {"removed": symbol.upper()}
