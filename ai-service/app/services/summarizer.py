"""Extractive complaint summarization (fact-preserving, zero fabrication)."""

from __future__ import annotations

import re

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?।])\s+")
TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)


def extractive_summarize(text: str, max_chars: int = 220) -> str:
    """Produce a concise extractive summary from the original complaint text."""
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return "No complaint details provided."

    if len(cleaned) <= max_chars:
        return cleaned

    sentences = [s.strip() for s in SENTENCE_SPLIT_RE.split(cleaned) if s.strip()]
    if len(sentences) <= 1:
        return cleaned[: max_chars - 3].rstrip() + "..."

    # Score sentences by unique informative token coverage + lead bias
    scored: list[tuple[float, int, str]] = []
    for idx, sent in enumerate(sentences):
        tokens = [t.lower() for t in TOKEN_RE.findall(sent) if len(t) > 2]
        lead_bonus = 1.25 if idx == 0 else 1.0
        score = len(set(tokens)) * lead_bonus
        scored.append((score, idx, sent))

    scored.sort(key=lambda item: (-item[0], item[1]))
    selected = sorted(scored[:2], key=lambda item: item[1])
    summary = " ".join(s for _, _, s in selected)

    if len(summary) > max_chars:
        return summary[: max_chars - 3].rstrip() + "..."
    return summary
