"""Cross-lingual hybrid semantic-lexicon + subword TF-IDF duplicate similarity."""

from __future__ import annotations

from collections import Counter
import math
import re

from app.services.language import detect_language
from app.services.translator import get_translator

TOKEN_RE = re.compile(r"[^\W_]{2,}", re.UNICODE)


def _extract_multilingual_grams(text: str, bridged_text: str) -> Counter[str]:
    grams: Counter[str] = Counter()

    for w in TOKEN_RE.findall(text.lower()):
        grams[f"orig_w:{w}"] += 1

    # Cross-lingual semantic concept + locality tokens (ASCII bridged tokens only,
    # preventing same-language Indic stopwords from outweighing cross-lingual matches)
    if bridged_text:
        b_words = re.findall(r"[a-z0-9]{2,}", bridged_text.lower())
        for w in b_words:
            grams[f"sem_w:{w}"] += 6
        for i in range(len(b_words) - 1):
            grams[f"sem_b:{b_words[i]}_{b_words[i + 1]}"] += 4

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
    """Find similar complaints across languages without rejecting the incoming complaint."""
    filtered = [c for c in candidates if c.get("complaint_id") != complaint_id and c.get("text")]
    if not filtered or not complaint_text.strip():
        return []

    translator = get_translator()
    q_lang = detect_language(complaint_text)
    q_bridged, _ = translator.bridge_to_english(complaint_text, q_lang)

    cand_bridged_list: list[str] = []
    for c in filtered:
        c_lang = detect_language(c["text"])
        c_bridged, _ = translator.bridge_to_english(c["text"], c_lang)
        cand_bridged_list.append(c_bridged)

    raw_grams = [_extract_multilingual_grams(complaint_text, q_bridged)] + [
        _extract_multilingual_grams(c["text"], b)
        for c, b in zip(filtered, cand_bridged_list)
    ]
    n_docs = len(raw_grams)

    df: Counter[str] = Counter()
    for g in raw_grams:
        df.update(g.keys())

    idf = {term: math.log((1.0 + n_docs) / (1.0 + freq)) + 1.0 for term, freq in df.items()}

    def to_tfidf(g: Counter[str]) -> dict[str, float]:
        return {term: (1.0 + math.log(cnt)) * idf[term] for term, cnt in g.items()}

    query_vec = to_tfidf(raw_grams[0])
    query_sem_vec = {k: v for k, v in query_vec.items() if k.startswith("sem_")}
    query_sem_tokens = {t.lower() for t in TOKEN_RE.findall(q_bridged)}
    matches: list[dict] = []

    for idx, cand in enumerate(filtered):
        cand_vec = to_tfidf(raw_grams[idx + 1])
        c_lang = detect_language(cand["text"])
        if q_lang != c_lang and query_sem_vec:
            cand_sem_vec = {k: v for k, v in cand_vec.items() if k.startswith("sem_")}
            score_val = _cosine(query_sem_vec, cand_sem_vec)
        else:
            score_val = _cosine(query_vec, cand_vec)
        if score_val < threshold:
            continue

        cand_sem_tokens = {t.lower() for t in TOKEN_RE.findall(cand_bridged_list[idx])}
        overlap = sorted(query_sem_tokens & cand_sem_tokens)[:5]
        explanation = (
            f"Cross-lingual concept match: {', '.join(overlap)}"
            if overlap
            else "Subword/lexical similarity"
        )
        summary_text = cand.get("summary") or cand["text"][:160]
        match_obj: dict = {
            "complaint_id": cand["complaint_id"],
            "similarity_score": round(score_val, 4),
            "summary": summary_text,
            "match_explanation": explanation,
        }
        if cand.get("department"):
            match_obj["department"] = cand["department"]
        if cand.get("reference_id"):
            match_obj["reference_id"] = cand["reference_id"]
        matches.append(match_obj)

    matches.sort(key=lambda m: m["similarity_score"], reverse=True)
    return matches[:top_k]
