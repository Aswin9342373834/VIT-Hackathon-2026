"""Deterministic Unicode script + code-mix language detector and normalizer."""

from __future__ import annotations

import re
import unicodedata

TAMIL_RE = re.compile(r"[\u0B80-\u0BFF]")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
TELUGU_RE = re.compile(r"[\u0C00-\u0C7F]")
LATIN_WORD_RE = re.compile(r"[a-zA-Z]+")

TA_EN_MARKERS = {
    "pakkathula", "iruku", "irukku", "aagi", "aaguthu", "aagiduchu", "varuthu",
    "varala", "venum", "pannunga", "pannama", "pannanum", "thanni", "romba",
    "kitta", "kooda", "illa", "illama", "maari", "theriyala", "eppo", "enna",
    "munnadi", "oru", "periya", "suththamaa", "tholla", "kosu", "veetuku",
    "nadanthu", "nadanthuruku", "kudunga", "anuppunga", "sollunga", "inga",
}


def normalize_complaint_text(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).strip().split())


def detect_language(text: str) -> str:
    """Detect en, ta, ta-en, hi, or te without external network dependencies."""
    if not text or not text.strip():
        return "en"

    ta_count = len(TAMIL_RE.findall(text))
    hi_count = len(DEVANAGARI_RE.findall(text))
    te_count = len(TELUGU_RE.findall(text))

    max_indic = max(ta_count, hi_count, te_count)
    if max_indic >= 2:
        if ta_count == max_indic:
            return "ta"
        if hi_count == max_indic:
            return "hi"
        return "te"

    words = {w.lower() for w in LATIN_WORD_RE.findall(text)}
    if words & TA_EN_MARKERS or re.search(r"-(?:la|aa|ku|um|oda|aala)\b", text.lower()):
        return "ta-en"

    return "en"
