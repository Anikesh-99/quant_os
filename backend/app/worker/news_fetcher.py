import re
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

import feedparser

logger = logging.getLogger(__name__)

FEEDS = [
    ("Reuters", "https://feeds.reuters.com/reuters/businessNews"),
    ("Yahoo Finance", "https://finance.yahoo.com/rss/topstories"),
    ("MarketWatch", "https://feeds.marketwatch.com/marketwatch/topstories"),
]

_HTML_TAG = re.compile(r"<[^>]+>")


@dataclass
class NewsItem:
    title: str
    url: str
    source: str
    summary: str
    published_at: datetime


def _parse_date(raw: str) -> datetime:
    try:
        return parsedate_to_datetime(raw).astimezone(timezone.utc).replace(tzinfo=None)
    except Exception:
        return datetime.utcnow()


def _strip_html(text: str) -> str:
    return _HTML_TAG.sub("", text).strip()


def fetch_news() -> list[NewsItem]:
    items: list[NewsItem] = []

    for source, url in FEEDS:
        try:
            feed = feedparser.parse(url)
            for entry in feed.entries[:15]:
                title = entry.get("title", "").strip()
                link = entry.get("link", "").strip()
                if not title or not link:
                    continue

                raw_summary = entry.get("summary", "") or entry.get("description", "")
                summary = _strip_html(raw_summary)[:600]

                items.append(NewsItem(
                    title=title,
                    url=link,
                    source=source,
                    summary=summary,
                    published_at=_parse_date(entry.get("published", "")),
                ))
        except Exception as exc:
            logger.warning("Failed to fetch feed %s: %s", url, exc)

    return items
