from fastapi import APIRouter
from pydantic import BaseModel

from app.services.backtest_service import run_backtest


router = APIRouter(prefix="/backtest", tags=["backtest"])


class BacktestRequest(BaseModel):
    symbol: str


@router.post("/")
async def backtest(request: BacktestRequest):
    return await run_backtest(request.symbol)