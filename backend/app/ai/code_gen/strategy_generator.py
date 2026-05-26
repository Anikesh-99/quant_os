import re

from anthropic import AsyncAnthropic
from app.core.config import settings

_client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)

_SYSTEM = """You are a quantitative strategy developer. Write a complete, runnable Python backtesting script.

Rules (non-negotiable):
- Fetch data with: data = yf.download("SPY", period="5y", auto_adjust=True, progress=False)
- Implement the specific signal described using pandas (rolling, shift, pct_change, etc.)
- Simulate the portfolio with vectorbt: vbt.Portfolio.from_signals(close, entries, exits)
- The very last line of stdout must be a single JSON object:
  {"sharpe": <float>, "max_drawdown": <float>, "total_return": <float>, "description": "<one sentence>"}
- No other print statements
- Wrap everything in try/except; on error print: {"error": "<message>"}
- No external API calls, no file I/O, no user input
- Available imports only: yfinance as yf, pandas as pd, numpy as np, vectorbt as vbt, json, warnings
- Under 60 lines total"""

_CODE_BLOCK = re.compile(r"```(?:python)?\n(.*?)```", re.DOTALL)


async def generate_strategy_code(question: str, answer: str, context: str) -> str:
    prompt = (
        f"Research question: {question}\n\n"
        f"Strategy description from papers:\n{answer[:2000]}\n\n"
        "Write the backtesting script. Use SPY as the default symbol unless the strategy clearly implies another asset."
    )

    response = await _client.messages.create(
        model="claude-opus-4-7",
        max_tokens=2048,
        system=[{"type": "text", "text": _SYSTEM, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": prompt}],
    )

    raw = response.content[0].text
    match = _CODE_BLOCK.search(raw)
    return match.group(1).strip() if match else raw.strip()
