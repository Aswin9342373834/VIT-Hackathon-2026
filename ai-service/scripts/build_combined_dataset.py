"""Build validated combined CivicDex + JANASETU 200-record experimental dataset.

Preserves all original datasets unchanged and writes outputs to ai-service/data/processed/.
"""

from __future__ import annotations

from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import random
import re
import sys
import unicodedata

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

CIVICDEX_ADAPTED = AI_SERVICE_ROOT / "data" / "external" / "civicdex" / "civicdex_adapted.csv"
JANASETU_200 = AI_SERVICE_ROOT / "data" / "complaints_200_backup.csv"
PROCESSED_DIR = AI_SERVICE_ROOT / "data" / "processed"

GRIEVANCE_INTENTS = {"complaint", "follow_up", "escalation"}

CIVICDEX_CATEGORY_MAP = {
    "water_supply": "Water",
    "roads": "Roads",
    "electricity": "Electricity",
    "street_lighting": "Electricity",
    "sanitation": "Sanitation",
    "drainage": "Sanitation",
    "public_health": "Health",
}

CIVICDEX_LANG_MAP = {
    "tamil": "ta",
    "tanglish": "ta-en",
    "code_mixed": "ta-en",
    "english": "en",
}

URGENCY_MAP = {
    "low": "LOW",
    "medium": "MEDIUM",
    "high": "HIGH",
    "critical": "CRITICAL",
}

FIELDNAMES = [
    "record_id",
    "source",
    "original_text",
    "normalized_text",
    "english_gloss",
    "language",
    "intent",
    "original_category",
    "department",
    "urgency",
    "duplicate_group_id",
]


def normalize_text(text: str) -> str:
    cleaned = unicodedata.normalize("NFKC", text).strip().lower()
    cleaned = re.sub(r"[^\w\s]", " ", cleaned, flags=re.UNICODE)
    return " ".join(cleaned.split())


def assign_near_duplicate_groups(rows: list[dict[str, str]]) -> dict[str, int]:
    """Group exact normalized matches and preserve existing JANASETU duplicate_group_id."""
    norm_to_gid: dict[str, str] = {}
    auto_idx = 1
    exact_norm_dups = 0

    for r in rows:
        if r["duplicate_group_id"]:
            norm_to_gid.setdefault(r["normalized_text"], r["duplicate_group_id"])
            continue
        norm = r["normalized_text"]
        if norm in norm_to_gid:
            r["duplicate_group_id"] = norm_to_gid[norm]
            exact_norm_dups += 1
        else:
            gid = f"CDX-GRP-{auto_idx:04d}"
            auto_idx += 1
            norm_to_gid[norm] = gid
            r["duplicate_group_id"] = gid

    # Near-duplicate pass within same department using Jaccard >= 0.80 on normalized tokens
    by_dept: dict[str, list[dict[str, str]]] = defaultdict(list)
    for r in rows:
        by_dept[r["department"]].append(r)

    near_dup_merges = 0
    for _dept, dept_rows in by_dept.items():
        token_sets = [set(r["normalized_text"].split()) for r in dept_rows]
        for i in range(len(dept_rows)):
            if len(token_sets[i]) < 4:
                continue
            for j in range(i + 1, len(dept_rows)):
                if dept_rows[i]["duplicate_group_id"] == dept_rows[j]["duplicate_group_id"]:
                    continue
                if len(token_sets[j]) < 4:
                    continue
                inter = len(token_sets[i] & token_sets[j])
                union = len(token_sets[i] | token_sets[j])
                if union > 0 and (inter / union) >= 0.80:
                    dept_rows[j]["duplicate_group_id"] = dept_rows[i]["duplicate_group_id"]
                    near_dup_merges += 1

    grp_counts = Counter(r["duplicate_group_id"] for r in rows)
    return {
        "exact_normalized_duplicates_grouped": exact_norm_dups,
        "near_duplicate_merges_jaccard_080": near_dup_merges,
        "multi_record_duplicate_groups": sum(1 for c in grp_counts.values() if c > 1),
        "records_in_duplicate_groups": sum(c for c in grp_counts.values() if c > 1),
    }


def split_group_aware(
    rows: list[dict[str, str]], train_ratio: float = 0.70, val_ratio: float = 0.15, seed: int = 2026
) -> tuple[list[dict[str, str]], list[dict[str, str]], list[dict[str, str]]]:
    rng = random.Random(seed)
    by_dept_groups: dict[str, dict[str, list[dict[str, str]]]] = defaultdict(lambda: defaultdict(list))
    for r in rows:
        by_dept_groups[r["department"]][r["duplicate_group_id"]].append(r)

    train_rows, val_rows, test_rows = [], [], []
    for _dept, gmap in sorted(by_dept_groups.items()):
        gids = list(gmap.keys())
        rng.shuffle(gids)
        total = sum(len(v) for v in gmap.values())
        t_val = max(1, round(total * val_ratio))
        t_test = max(1, round(total * (1.0 - train_ratio - val_ratio)))
        c_val = 0
        c_test = 0
        for gid in gids:
            grp = gmap[gid]
            if c_test < t_test:
                test_rows.extend(grp)
                c_test += len(grp)
            elif c_val < t_val:
                val_rows.extend(grp)
                c_val += len(grp)
            else:
                train_rows.extend(grp)

    tg = {r["duplicate_group_id"] for r in train_rows}
    vg = {r["duplicate_group_id"] for r in val_rows}
    teg = {r["duplicate_group_id"] for r in test_rows}
    assert tg.isdisjoint(vg) and tg.isdisjoint(teg) and vg.isdisjoint(teg), "Duplicate leakage!"
    return train_rows, val_rows, test_rows


def write_csv(path: Path, rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDNAMES)
        w.writeheader()
        w.writerows(rows)


def main() -> None:
    with CIVICDEX_ADAPTED.open("r", encoding="utf-8-sig") as f:
        cdx_raw = list(csv.DictReader(f))
    with JANASETU_200.open("r", encoding="utf-8-sig") as f:
        js_raw = list(csv.DictReader(f))

    cdx_filtered = [r for r in cdx_raw if (r.get("intent") or "").strip() in GRIEVANCE_INTENTS]
    removed_intents = dict(Counter(r["intent"] for r in cdx_raw if r["intent"] not in GRIEVANCE_INTENTS))

    combined_all: list[dict[str, str]] = []
    for r in cdx_filtered:
        orig_cat = (r.get("category") or "").strip()
        dept = CIVICDEX_CATEGORY_MAP.get(orig_cat, "unknown")
        raw_urg = (r.get("urgency") or "").strip().lower()
        urg = URGENCY_MAP.get(raw_urg, "unknown")
        lang = CIVICDEX_LANG_MAP.get((r.get("language_type") or "").strip().lower(), "unknown")
        combined_all.append(
            {
                "record_id": r["request_id"],
                "source": "civicdex_adapted",
                "original_text": r["raw_text"],
                "normalized_text": normalize_text(r["raw_text"]),
                "english_gloss": r.get("english_gloss", ""),
                "language": lang,
                "intent": r["intent"],
                "original_category": orig_cat,
                "department": dept,
                "urgency": urg,
                "duplicate_group_id": "",
            }
        )

    for r in js_raw:
        combined_all.append(
            {
                "record_id": r["complaint_id"],
                "source": "janasetu_200",
                "original_text": r["complaint_text"],
                "normalized_text": normalize_text(r["complaint_text"]),
                "english_gloss": r.get("summary_reference", ""),
                "language": r["language"],
                "intent": "complaint",
                "original_category": r["category"],
                "department": r["category"],
                "urgency": r["urgency"],
                "duplicate_group_id": r["duplicate_group_id"],
            }
        )

    dup_stats = assign_near_duplicate_groups(combined_all)
    combined_6dept = [r for r in combined_all if r["department"] != "unknown"]
    unknown_rows = [r for r in combined_all if r["department"] == "unknown"]

    train_rows, val_rows, test_rows = split_group_aware(combined_6dept)

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    write_csv(PROCESSED_DIR / "combined_all.csv", combined_all)
    write_csv(PROCESSED_DIR / "combined_6dept.csv", combined_6dept)
    write_csv(PROCESSED_DIR / "train.csv", train_rows)
    write_csv(PROCESSED_DIR / "validation.csv", val_rows)
    write_csv(PROCESSED_DIR / "test.csv", test_rows)

    summary = {
        "counts": {
            "civicdex_adapted_raw": len(cdx_raw),
            "civicdex_after_intent_filter": len(cdx_filtered),
            "civicdex_removed_non_grievance": len(cdx_raw) - len(cdx_filtered),
            "removed_intents_breakdown": removed_intents,
            "janasetu_200_retained": len(js_raw),
            "combined_all_total": len(combined_all),
            "combined_unknown_department": len(unknown_rows),
            "combined_6dept_total": len(combined_6dept),
        },
        "department_distribution_all": dict(Counter(r["department"] for r in combined_all)),
        "language_distribution_6dept": dict(Counter(r["language"] for r in combined_6dept)),
        "urgency_distribution_6dept": dict(Counter(r["urgency"] for r in combined_6dept)),
        "duplicate_analysis": dup_stats,
        "splits_6dept": {
            "train": len(train_rows),
            "validation": len(val_rows),
            "test": len(test_rows),
            "group_leakage_detected": False,
        },
    }
    (PROCESSED_DIR / "dataset_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
