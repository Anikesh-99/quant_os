from dataclasses import dataclass
from anthropic import Anthropic
from app.core.config import settings

_client = Anthropic(api_key=settings.ANTHROPIC_API_KEY)

# Topics you care about — edit this list to tune the filter
RESEARCH_FOCUS = """
- portfolio optimization and asset allocation
- systematic trading strategies and alpha generation
- risk models (factor models, VaR, CVaR)
- volatility modelling and forecasting
- market microstructure
- machine learning applied to finance
"""

_SYSTEM = (
    "You are a quantitative finance research filter. "
    "Reply in exactly two lines:\n"
    "Line 1: yes or no\n"
    "Line 2: one sentence explaining why"
)


@dataclass
class FilterResult:
    relevant: bool
    reason: str


def check_relevance(title: str, summary: str) -> FilterResult:
    """Return a FilterResult with the decision and a one-line reason."""
    prompt = (
        f"Research focus areas:\n{RESEARCH_FOCUS}\n\n"
        f"Paper title: {title}\n\n"
        f"Abstract: {summary}\n\n"
        "Is this paper relevant to at least one of the focus areas?"
    )

    response = _client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=60,
        system=_SYSTEM,
        messages=[{"role": "user", "content": prompt}],
    )

    lines = response.content[0].text.strip().splitlines()
    relevant = lines[0].strip().lower().startswith("yes")
    reason = lines[1].strip() if len(lines) > 1 else "no reason provided"
    return FilterResult(relevant=relevant, reason=reason)
