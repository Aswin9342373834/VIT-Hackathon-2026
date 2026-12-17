"""Comprehensive benchmark evaluation for JANASETU AI v2.0.0 vs raw v1.0.0 baseline."""

from __future__ import annotations

import json
import os
from pathlib import Path
import pickle
import sys
import time
import tracemalloc

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.ml.pipeline import build_classifier_pipeline  # noqa: E402
from app.services.similarity import find_similar_complaints  # noqa: E402
from scripts.train import BUNDLE_PATH, build_feature_text, load_dataset, split_train_test  # noqa: E402

REPORTS_DIR = AI_SERVICE_ROOT / "reports"
RESULTS_JSON = REPORTS_DIR / "evaluation_results.json"
REPORT_MD = REPORTS_DIR / "evaluation_report.md"


def compute_classification_metrics(
    y_true: list[str], y_pred: list[str], labels: list[str]
) -> dict:
    label_to_idx = {l: i for i, l in enumerate(labels)}
    cm = [[0] * len(labels) for _ in range(len(labels))]
    for yt, yp in zip(y_true, y_pred):
        cm[label_to_idx[yt]][label_to_idx[yp]] += 1

    correct = sum(cm[i][i] for i in range(len(labels)))
    accuracy = correct / max(1, len(y_true))

    precisions: list[float] = []
    recalls: list[float] = []
    f1s: list[float] = []
    per_class_f1: dict[str, float] = {}
    per_class_recall: dict[str, float] = {}

    for i, lbl in enumerate(labels):
        tp = cm[i][i]
        fp = sum(cm[r][i] for r in range(len(labels)) if r != i)
        fn = sum(cm[i][c] for c in range(len(labels)) if c != i)
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        precisions.append(prec)
        recalls.append(rec)
        f1s.append(f1)
        per_class_f1[lbl] = round(f1, 4)
        per_class_recall[lbl] = round(rec, 4)

    return {
        "accuracy": round(accuracy, 4),
        "precision_macro": round(sum(precisions) / len(labels), 4),
        "recall_macro": round(sum(recalls) / len(labels), 4),
        "macro_f1": round(sum(f1s) / len(labels), 4),
        "per_class_f1": per_class_f1,
        "per_class_recall": per_class_recall,
    }


def compute_per_language_f1(
    rows: list[dict[str, str]], y_true: list[str], y_pred: list[str], labels: list[str]
) -> dict[str, float]:
    langs = sorted({r["language"] for r in rows})
    out: dict[str, float] = {}
    for lang in langs:
        sub_t = [yt for r, yt in zip(rows, y_true) if r["language"] == lang]
        sub_p = [yp for r, yp in zip(rows, y_pred) if r["language"] == lang]
        out[lang] = compute_classification_metrics(sub_t, sub_p, labels)["macro_f1"]
    return out


def evaluate_duplicate_retrieval(rows: list[dict[str, str]], k: int = 3) -> dict[str, float]:
    group_counts: dict[str, int] = {}
    for r in rows:
        gid = r["duplicate_group_id"]
        group_counts[gid] = group_counts.get(gid, 0) + 1

    dup_rows = [r for r in rows if group_counts[r["duplicate_group_id"]] > 1]
    if not dup_rows:
        return {"precision_at_1": 0.0, "precision_at_3": 0.0, "recall_at_3": 0.0, "mrr": 0.0, "queries": 0}

    candidates = [
        {
            "complaint_id": r["complaint_id"],
            "text": r["complaint_text"],
            "summary": r["summary_reference"],
            "department": r["department"],
        }
        for r in rows
    ]

    p1, pk, rk, mrr = [], [], [], []
    for q in dup_rows:
        expected = {
            r["complaint_id"]
            for r in rows
            if r["duplicate_group_id"] == q["duplicate_group_id"] and r["complaint_id"] != q["complaint_id"]
        }
        matches = find_similar_complaints(q["complaint_id"], q["complaint_text"], candidates, threshold=0.10, top_k=k)
        got = [m["complaint_id"] for m in matches]
        p1.append(1.0 if got and got[0] in expected else 0.0)
        hits = len(expected & set(got))
        pk.append(hits / k)
        rk.append(hits / len(expected))
        rr = 0.0
        for rank, cid in enumerate(got, start=1):
            if cid in expected:
                rr = 1.0 / rank
                break
        mrr.append(rr)

    n = len(dup_rows)
    return {
        "precision_at_1": round(sum(p1) / n, 4),
        "precision_at_3": round(sum(pk) / n, 4),
        "recall_at_3": round(sum(rk) / n, 4),
        "mrr": round(sum(mrr) / n, 4),
        "queries": n,
    }


def main() -> None:
    rows = load_dataset()
    train_rows, test_rows = split_train_test(rows)

    # 1. Raw-text baseline v1.0.0 trained on exact same split
    raw_train_x = [r["complaint_text"] for r in train_rows]
    raw_test_x = [r["complaint_text"] for r in test_rows]
    y_dept_train = [r["category"] for r in train_rows]
    y_urg_train = [r["urgency"] for r in train_rows]
    y_dept_test = [r["category"] for r in test_rows]
    y_urg_test = [r["urgency"] for r in test_rows]

    base_dept = build_classifier_pipeline(seed=2026).fit(raw_train_x, y_dept_train)
    base_urg = build_classifier_pipeline(seed=2026).fit(raw_train_x, y_urg_train)
    base_dept_pred = base_dept.predict(raw_test_x)
    base_urg_pred = base_urg.predict(raw_test_x)

    # 2. Upgraded v2.0.0 bundle from disk
    tracemalloc.start()
    with BUNDLE_PATH.open("rb") as f:
        bundle = pickle.load(f)
    _, peak_mem_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    v2_dept_model = bundle["department_model"]
    v2_urg_model = bundle["urgency_model"]
    v2_test_x = [build_feature_text(r) for r in test_rows]

    t0 = time.perf_counter()
    v2_dept_pred = v2_dept_model.predict(v2_test_x)
    v2_urg_pred = v2_urg_model.predict(v2_test_x)
    latency_ms = round(((time.perf_counter() - t0) * 1000.0) / max(1, len(test_rows)), 3)

    dept_labels = sorted(set(y_dept_test))
    urg_labels = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

    base_dept_m = compute_classification_metrics(y_dept_test, base_dept_pred, dept_labels)
    v2_dept_m = compute_classification_metrics(y_dept_test, v2_dept_pred, dept_labels)
    base_urg_m = compute_classification_metrics(y_urg_test, base_urg_pred, urg_labels)
    v2_urg_m = compute_classification_metrics(y_urg_test, v2_urg_pred, urg_labels)

    results = {
        "dataset_total": len(rows),
        "train_records": len(train_rows),
        "test_records": len(test_rows),
        "model_version": bundle["model_version"],
        "bundle_size_mb": round(os.path.getsize(BUNDLE_PATH) / (1024 * 1024), 3),
        "peak_load_memory_mb": round(peak_mem_bytes / (1024 * 1024), 3),
        "mean_inference_latency_ms": latency_ms,
        "baseline_v1": {
            "department": base_dept_m,
            "department_per_language_f1": compute_per_language_f1(test_rows, y_dept_test, base_dept_pred, dept_labels),
            "urgency": base_urg_m,
            "critical_urgency_recall": base_urg_m["per_class_recall"]["CRITICAL"],
        },
        "upgraded_v2": {
            "department": v2_dept_m,
            "department_per_language_f1": compute_per_language_f1(test_rows, y_dept_test, v2_dept_pred, dept_labels),
            "urgency": v2_urg_m,
            "critical_urgency_recall": v2_urg_m["per_class_recall"]["CRITICAL"],
        },
        "duplicate_retrieval_test_split": evaluate_duplicate_retrieval(test_rows, k=3),
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")
    REPORT_MD.write_text(
        f"# Evaluation Summary ({bundle['model_version']})\n\n"
        f"- Dataset: {len(rows)} records (Train {len(train_rows)} / Held-out Test {len(test_rows)})\n"
        f"- Department Macro F1: v1={base_dept_m['macro_f1']} -> v2={v2_dept_m['macro_f1']}\n"
        f"- Urgency Macro F1: v1={base_urg_m['macro_f1']} -> v2={v2_urg_m['macro_f1']}\n"
        f"- Critical Urgency Recall: v2={v2_urg_m['per_class_recall']['CRITICAL']}\n"
        f"- Duplicate Retrieval (Test Split): {results['duplicate_retrieval_test_split']}\n"
        f"- Mean Inference Latency: {latency_ms} ms/record\n",
        encoding="utf-8",
    )
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
