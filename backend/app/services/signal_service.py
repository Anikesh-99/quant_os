import logging
import math
from datetime import date

import yfinance as yf
from sqlalchemy.orm import Session

from app.db.models.signal import Signal
from app.db.models.watchlist import WatchlistSymbol

logger = logging.getLogger(__name__)

DEFAULT_WATCHLIST = ["SPY", "QQQ", "IWM", "GLD", "TLT", "BTC-USD"]


def seed_watchlist(db: Session) -> None:
    for symbol in DEFAULT_WATCHLIST:
        if not db.query(WatchlistSymbol).filter_by(symbol=symbol).first():
            db.add(WatchlistSymbol(symbol=symbol))
    db.commit()


def _safe_float(v) -> float | None:
    try:
        f = float(v)
        return None if math.isnan(f) or math.isinf(f) else f
    except (TypeError, ValueError):
        return None


def _compute_one(symbol: str) -> dict | None:
    try:
        data = yf.download(symbol, period="1y", auto_adjust=True, progress=False)
        if data.empty or len(data) < 50:
            return None

        close = data["Close"].squeeze()
        fast_ma = _safe_float(close.rolling(20).mean().iloc[-1])
        slow_ma = _safe_float(close.rolling(50).mean().iloc[-1])
        close_price = _safe_float(close.iloc[-1])

        if fast_ma is None or slow_ma is None or close_price is None:
            return None

        return {
            "symbol": symbol,
            "date": date.today(),
            "signal": "long" if fast_ma > slow_ma else "flat",
            "close_price": close_price,
            "fast_ma": fast_ma,
            "slow_ma": slow_ma,
        }
    except Exception as exc:
        logger.warning("Failed to compute signal for %s: %s", symbol, exc)
        return None


def compute_signals(db: Session) -> list[dict]:
    symbols = [r.symbol for r in db.query(WatchlistSymbol).all()]
    results = []

    for symbol in symbols:
        row = _compute_one(symbol)
        if not row:
            continue

        existing = db.query(Signal).filter_by(symbol=symbol, date=row["date"]).first()
        if existing:
            existing.signal = row["signal"]
            existing.close_price = row["close_price"]
            existing.fast_ma = row["fast_ma"]
            existing.slow_ma = row["slow_ma"]
        else:
            db.add(Signal(**row))

        results.append({**row, "date": row["date"].isoformat()})

    db.commit()
    return results


def get_current_signals(db: Session) -> list[dict]:
    today = date.today()
    rows = db.query(Signal).filter_by(date=today).order_by(Signal.symbol).all()
    if not rows:
        return compute_signals(db)
    return [_row_to_dict(r) for r in rows]


def get_signal_history(db: Session, symbol: str, days: int = 30) -> list[dict]:
    rows = (
        db.query(Signal)
        .filter(Signal.symbol == symbol)
        .order_by(Signal.date.desc())
        .limit(days)
        .all()
    )
    return [_row_to_dict(r) for r in rows]


def _row_to_dict(r: Signal) -> dict:
    return {
        "symbol": r.symbol,
        "signal": r.signal,
        "close_price": _safe_float(r.close_price),
        "fast_ma": _safe_float(r.fast_ma),
        "slow_ma": _safe_float(r.slow_ma),
        "date": r.date.isoformat(),
    }
