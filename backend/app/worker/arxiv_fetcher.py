import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass

# Use rss.arxiv.org — separate host, no API rate limiting
RSS_BASE = "https://rss.arxiv.org/rss"

# Subcategories to harvest; each has its own RSS feed
SUBCATEGORIES = ["q-fin.PM", "q-fin.TR", "q-fin.ST", "q-fin.RM", "q-fin.MF"]

_DC = "{http://purl.org/dc/elements/1.1/}"
_RETRY_DELAYS = [10, 30, 60]


@dataclass
class ArxivPaper:
    arxiv_id: str
    title: str
    authors: str
    summary: str
    pdf_url: str


def _fetch_url(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "QuantOS/1.0 (mailto:b.anikesh@gmail.com)"},
    )
    for attempt, wait in enumerate([0] + _RETRY_DELAYS):
        if wait:
            time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < len(_RETRY_DELAYS):
                continue
            raise


def _parse_rss(xml_data: bytes, seen_ids: set[str]) -> list[ArxivPaper]:
    root = ET.fromstring(xml_data)
    channel = root.find("channel")
    if channel is None:
        return []

    papers = []
    for item in channel.findall("item"):
        link_el = item.find("link")
        if link_el is None:
            continue
        abs_url = (link_el.text or "").strip()
        # Extract id like "2605.11180" or "2605.11180v1"
        arxiv_id = abs_url.split("/abs/")[-1].split("v")[0] if "/abs/" in abs_url else ""
        if not arxiv_id or arxiv_id in seen_ids:
            continue

        title_el = item.find("title")
        title = (title_el.text or "").strip().replace("\n", " ") if title_el is not None else ""

        desc_el = item.find("description")
        raw = (desc_el.text or "").strip() if desc_el is not None else ""
        # Strip "arXiv:XXXX Announce Type: new\nAbstract:" prefix
        if "Abstract:" in raw:
            summary = raw.split("Abstract:", 1)[1].strip().replace("\n", " ")
        else:
            summary = raw.replace("\n", " ")

        creator_el = item.find(f"{_DC}creator")
        authors = (creator_el.text or "").strip() if creator_el is not None else ""

        pdf_url = abs_url.replace("/abs/", "/pdf/") + ".pdf"

        seen_ids.add(arxiv_id)
        papers.append(ArxivPaper(
            arxiv_id=arxiv_id,
            title=title,
            authors=authors,
            summary=summary,
            pdf_url=pdf_url,
        ))

    return papers


def fetch_recent_papers(max_results: int = 50) -> list[ArxivPaper]:
    """Fetch recent q-fin papers via arXiv RSS feeds (no API rate limits)."""
    seen: set[str] = set()
    all_papers: list[ArxivPaper] = []

    for subcat in SUBCATEGORIES:
        if len(all_papers) >= max_results:
            break
        try:
            xml_data = _fetch_url(f"{RSS_BASE}/{subcat}")
            papers = _parse_rss(xml_data, seen)
            all_papers.extend(papers)
            time.sleep(1)  # polite delay between feeds
        except Exception as exc:
            import logging
            logging.getLogger(__name__).warning("RSS fetch failed for %s: %s", subcat, exc)

    return all_papers[:max_results]


def download_pdf(pdf_url: str) -> bytes:
    return _fetch_url(pdf_url, timeout=60)
