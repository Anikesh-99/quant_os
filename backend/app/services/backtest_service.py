import yfinance as yf

from app.quant.backtesting.engine import BacktestEngine


engine = BacktestEngine()


async def run_backtest(symbol: str):
    data = yf.download(symbol, auto_adjust=True)
    close_prices = data["Close"].squeeze()

    results = engine.run_moving_average_strategy(
        close_prices=close_prices,
    )

    return {
        "symbol": symbol,
        "metrics": results["metrics"],
    }