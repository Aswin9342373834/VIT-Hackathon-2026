"""Reproducible training script for JANASETU AI department & urgency classifiers."""

from __future__ import annotations

from collections import defaultdict
import csv
import json
from pathlib import Path
import pickle
import random
import sys

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.ml.pipeline import build_classifier_pipeline  # noqa: E402
from app.services.language import normalize_complaint_text  # noqa: E402
from app.services.translator import get_translator  # noqa: E402

DATA_CSV = AI_SERVICE_ROOT / "data" / "complaints.csv"
ARTIFACTS_DIR = AI_SERVICE_ROOT / "artifacts"
BUNDLE_PATH = ARTIFACTS_DIR / "triage_bundle.pkl"
META_PATH = ARTIFACTS_DIR / "model_metadata.json"
MODEL_VERSION = "multilingual-tfidf-logreg-v2.0.0"


def load_dataset() -> list[dict[str, str]]:
    with DATA_CSV.open("r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def split_train_test(
    rows: list[dict[str, str]], test_ratio: float = 0.2, seed: int = 2026
) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    """Stratified group-aware split preventing duplicate-group leakage across train & test."""
    rng = random.Random(seed)
    by_category_groups: dict[str, dict[str, list[dict[str, str]]]] = defaultdict(lambda: defaultdict(list))

    for r in rows:
        by_category_groups[r["category"]][r["duplicate_group_id"]].append(r)

    train_rows: list[dict[str, str]] = []
    test_rows: list[dict[str, str]] = []

    for _cat, group_map in sorted(by_category_groups.items()):
        group_ids = list(group_map.keys())
        rng.shuffle(group_ids)
        target_test = max(1, round(sum(len(v) for v in group_map.values()) * test_ratio))

        cat_test_count = 0
        for gid in group_ids:
            grp_rows = group_map[gid]
            if cat_test_count < target_test:
                test_rows.extend(grp_rows)
                cat_test_count += len(grp_rows)
            else:
                train_rows.extend(grp_rows)

    train_groups = {r["duplicate_group_id"] for r in train_rows}
    test_groups = {r["duplicate_group_id"] for r in test_rows}
    assert train_groups.isdisjoint(test_groups), "Duplicate group leakage detected!"

    return train_rows, test_rows


def build_feature_text(row: dict[str, str]) -> str:
    raw = normalize_complaint_text(row.get("original_complaint") or row["complaint_text"])
    lang = row.get("language") or "en"
    if lang == "en":
        return raw
    bridged, _ = get_translator().bridge_to_english(raw, lang)
    return f"{raw} {bridged}".strip()


def main() -> None:
    rows = load_dataset()
    train_rows, test_rows = split_train_test(rows)

    train_texts = [build_feature_text(r) for r in train_rows]
    train_cats = [r["category"] for r in train_rows]
    train_urg = [r["urgency"] for r in train_rows]

    dept_model = build_classifier_pipeline(seed=2026)
    dept_model.fit(train_texts, train_cats)

    urgency_model = build_classifier_pipeline(seed=2026)
    urgency_model.fit(train_texts, train_urg)

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model_version": MODEL_VERSION,
        "department_model": dept_model,
        "urgency_model": urgency_model,
        "department_classes": list(dept_model.classes_),
        "urgency_classes": list(urgency_model.classes_),
    }
    with BUNDLE_PATH.open("wb") as f:
        pickle.dump(bundle, f)

    meta = {
        "model_version": MODEL_VERSION,
        "algorithm": "Multilingual Normalized + Cross-Lingual Bridged TF-IDF (word 1-2 + char_wb 3-5) + Multinomial Logistic Regression",
        "total_records": len(rows),
        "train_records": len(train_rows),
        "test_records": len(test_rows),
        "split_strategy": "Stratified group-aware 80/20 split grouped by duplicate_group_id",
        "department_classes": list(dept_model.classes_),
        "urgency_classes": list(urgency_model.classes_),
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
