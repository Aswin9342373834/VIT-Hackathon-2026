"""Hybrid lexical (word TF-IDF) + subword (char_wb TF-IDF) cosine similarity."""

from __future__ import annotations

from collections import Counter
import math
import re

TOKEN_RE = re.compile(r"[^\W_]{3,}", re.UNICODE)


def _extract_hybrid_grams(text: str) -> Counter[str]:
    words = TOKEN_RE.findall(text.lower())
    grams: Counter[str] = Counter()
    for w in words:
        grams[f"w:{w}"] += 2
        padded = f" {w} "
        for n in (3, 4, 5):
            if len(padded) >= n:
                for i in range(len(padded) - n + 1):
                    grams[f"c:{padded[i : i + n]}"] += 1
    return grams


def _cosine(a: dict[str, float], b: dict[str, float]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(val * b.get(k, 0.0) for k, val in a.items())
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def find_similar_complaints(
    complaint_id: str,
    complaint_text: str,
    candidates: list[dict[str, str]],
    threshold: float = 0.25,
    top_k: int = 5,
) -> list[dict]:
    """Find similar complaints without modifying or rejecting the incoming complaint."""
    filtered = [c for c in candidates if c.get("complaint_id") != complaint_id and c.get("text")]
    if not filtered or not complaint_text.strip():
        return []

    all_docs = [complaint_text] + [c["text"] for c in filtered]
    n_docs = len(all_docs)
    raw_grams = [_extract_hybrid_grams(doc) for doc in all_docs]

    df: Counter[str] = Counter()
    for g in raw_grams:
        df.update(g.keys())

    idf = {term: math.log((1.0 + n_docs) / (1.0 + freq)) + 1.0 for term, freq in df.items()}

    def to_tfidf(g: Counter[str]) -> dict[str, float]:
        return {term: (1.0 + math.log(cnt)) * idf[term] for term, cnt in g.items()}

    query_vec = to_tfidf(raw_grams[0])
    query_tokens = {t.lower() for t in TOKEN_RE.findall(complaint_text)}
    matches: list[dict] = []

    for idx, cand in enumerate(filtered):
        cand_vec = to_tfidf(raw_grams[idx + 1])
        score_val = _cosine(query_vec, cand_vec)
        if score_val < threshold:
            continue

        cand_tokens = {t.lower() for t in TOKEN_RE.findall(cand["text"])}
        overlap = sorted(query_tokens & cand_tokens)[:5]
        explanation = (
            f"Shared terms: {', '.join(overlap)}"
            if overlap
            else "High character/subword n-gram overlap"
        )
        summary_text = cand.get("summary") or cand["text"][:160]
        matches.append(
            {
                "complaint_id": cand["complaint_id"],
                "similarity_score": round(score_val, 4),
                "summary": summary_text,
                "match_explanation": explanation,
            }
        )

    matches.sort(key=lambda m: m["similarity_score"], reverse=True)
    return matches[:top_k]
