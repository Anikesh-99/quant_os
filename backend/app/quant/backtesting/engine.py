import vectorbt as vbt

from app.quant.backtesting.metrics import Metrics


class BacktestEngine:
    def run_moving_average_strategy(
        self,
        close_prices,
        fast_window=20,
        slow_window=50,
    ):
        fast_ma = close_prices.rolling(fast_window).mean()
        slow_ma = close_prices.rolling(slow_window).mean()

        entries = fast_ma > slow_ma
        exits = fast_ma < slow_ma

        portfolio = vbt.Portfolio.from_signals(
            close_prices,
            entries,
            exits,
        )

        returns = portfolio.returns()

        metrics = {
            "sharpe": Metrics.sharpe_ratio(returns),
            "max_drawdown": Metrics.max_drawdown(
                portfolio.value()
            ),
            "total_return": portfolio.total_return(),
        }

        return {
            "metrics": metrics,
            "portfolio": portfolio,
        }