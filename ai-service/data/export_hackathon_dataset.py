"""Export 1,200-record hackathon synthetic grievance dataset & group-aware splits."""

from __future__ import annotations

from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import random
import sys

DATA_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(DATA_DIR.parent))

from data.generate_dataset import generate_records  # noqa: E402

URGENCY_TITLE_CASE = {
    "LOW": "Low",
    "MEDIUM": "Medium",
    "HIGH": "High",
    "CRITICAL": "Critical",
}

FIELDNAMES = [
    "complaint_id",
    "original_complaint",
    "language",
    "normalised_text",
    "department",
    "urgency",
    "summary",
    "duplicate_group_id",
    "urgency_reason",
]


def split_train_val_test(
    rows: list[dict[str, str]],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    seed: int = 2026,
) -> tuple[list[dict[str, str]], list[dict[str, str]], list[dict[str, str]]]:
    """Stratified group-aware 70/15/15 split preventing duplicate-group leakage."""
    rng = random.Random(seed)
    by_dept_groups: dict[str, dict[str, list[dict[str, str]]]] = defaultdict(lambda: defaultdict(list))

    for r in rows:
        by_dept_groups[r["department"]][r["duplicate_group_id"]].append(r)

    train_rows: list[dict[str, str]] = []
    val_rows: list[dict[str, str]] = []
    test_rows: list[dict[str, str]] = []

    for _dept, group_map in sorted(by_dept_groups.items()):
        group_ids = list(group_map.keys())
        rng.shuffle(group_ids)
        dept_total = sum(len(v) for v in group_map.values())
        target_val = round(dept_total * val_ratio)
        target_test = round(dept_total * (1.0 - train_ratio - val_ratio))

        val_count = 0
        test_count = 0
        for gid in group_ids:
            grp = group_map[gid]
            if test_count < target_test:
                test_rows.extend(grp)
                test_count += len(grp)
            elif val_count < target_val:
                val_rows.extend(grp)
                val_count += len(grp)
            else:
                train_rows.extend(grp)

    train_g = {r["duplicate_group_id"] for r in train_rows}
    val_g = {r["duplicate_group_id"] for r in val_rows}
    test_g = {r["duplicate_group_id"] for r in test_rows}
    assert train_g.isdisjoint(val_g), "Train/Val duplicate leakage!"
    assert train_g.isdisjoint(test_g), "Train/Test duplicate leakage!"
    assert val_g.isdisjoint(test_g), "Val/Test duplicate leakage!"

    return train_rows, val_rows, test_rows


def write_csv(path: Path, rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    raw_records = generate_records()
    records = [
        {
            "complaint_id": r["complaint_id"],
            "original_complaint": r["original_complaint"],
            "language": r["language"],
            "normalised_text": r["normalised_text"],
            "department": r["department"],
            "urgency": URGENCY_TITLE_CASE[r["urgency"]],
            "summary": r["summary"],
            "duplicate_group_id": r["duplicate_group_id"],
            "urgency_reason": r["urgency_reason"],
        }
        for r in raw_records
    ]

    assert len(records) == 1200, f"Expected 1200 records, got {len(records)}"
    dept_counts = dict(Counter(r["department"] for r in records))
    assert all(v == 200 for v in dept_counts.values()) and len(dept_counts) == 6

    train_rows, val_rows, test_rows = split_train_val_test(records)

    write_csv(DATA_DIR / "synthetic_grievances.csv", records)
    (DATA_DIR / "synthetic_grievances.json").write_text(
        json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    write_csv(DATA_DIR / "train.csv", train_rows)
    write_csv(DATA_DIR / "validation.csv", val_rows)
    write_csv(DATA_DIR / "test.csv", test_rows)

    grp_counts = Counter(r["duplicate_group_id"] for r in records)
    stats = {
        "dataset_name": "JANASETU AI Synthetic Citizen Grievance Dataset (HackNorth Polar Edition PS 1.3)",
        "dataset_type": "synthetic",
        "pii_present": False,
        "total_records": len(records),
        "splits": {
            "train": len(train_rows),
            "validation": len(val_rows),
            "test": len(test_rows),
            "group_leakage_detected": False,
        },
        "department_distribution": dept_counts,
        "language_distribution": dict(Counter(r["language"] for r in records)),
        "urgency_distribution": dict(Counter(r["urgency"] for r in records)),
        "duplicate_groups": {
            "multi_record_groups": sum(1 for c in grp_counts.values() if c > 1),
            "multi_record_total": sum(c for c in grp_counts.values() if c > 1),
            "unique_singleton_groups": sum(1 for c in grp_counts.values() if c == 1),
        },
        "files": [
            "ai-service/data/synthetic_grievances.csv",
            "ai-service/data/synthetic_grievances.json",
            "ai-service/data/train.csv",
            "ai-service/data/validation.csv",
            "ai-service/data/test.csv",
            "ai-service/data/dataset_statistics.json",
            "ai-service/data/complaints_200_backup.csv",
        ],
    }
    (DATA_DIR / "dataset_statistics.json").write_text(
        json.dumps(stats, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
