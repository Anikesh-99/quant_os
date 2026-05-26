import numpy as np


class Metrics:
    @staticmethod
    def sharpe_ratio(returns, risk_free_rate=0.0):
        excess_returns = returns - risk_free_rate

        return (
            np.sqrt(252)
            * excess_returns.mean()
            / excess_returns.std()
        )

    @staticmethod
    def max_drawdown(cumulative_returns):
        peak = cumulative_returns.cummax()
        drawdown = cumulative_returns / peak - 1

        return drawdown.min()