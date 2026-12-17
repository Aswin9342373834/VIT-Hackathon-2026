"""Evaluation script for JANASETU AI department, urgency, and duplicate models."""

from __future__ import annotations

import json
from pathlib import Path
import pickle
import sys
import time

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.services.similarity import find_similar_complaints  # noqa: E402
from scripts.train import BUNDLE_PATH, load_dataset, split_train_test  # noqa: E402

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
    per_class_precision: dict[str, float] = {}
    per_class_recall: dict[str, float] = {}
    per_class_f1: dict[str, float] = {}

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
        per_class_precision[lbl] = round(prec, 4)
        per_class_recall[lbl] = round(rec, 4)
        per_class_f1[lbl] = round(f1, 4)

    return {
        "labels": labels,
        "accuracy": round(accuracy, 4),
        "precision_macro": round(sum(precisions) / len(labels), 4),
        "recall_macro": round(sum(recalls) / len(labels), 4),
        "macro_f1": round(sum(f1s) / len(labels), 4),
        "per_class_precision": per_class_precision,
        "per_class_recall": per_class_recall,
        "per_class_f1": per_class_f1,
        "confusion_matrix": cm,
    }


def evaluate_duplicate_retrieval(rows: list[dict[str, str]], k: int = 3) -> dict[str, float]:
    """Evaluate Precision@1, Precision@K, Recall@K, and MRR on intentional duplicate pairs."""
    group_counts: dict[str, int] = {}
    for r in rows:
        gid = r["duplicate_group_id"]
        group_counts[gid] = group_counts.get(gid, 0) + 1

    dup_rows = [r for r in rows if group_counts[r["duplicate_group_id"]] > 1]
    if not dup_rows:
        return {
            "precision_at_1": 0.0,
            "precision_at_k": 0.0,
            "recall_at_k": 0.0,
            "mrr": 0.0,
            "k": k,
            "evaluated_queries": 0,
        }

    candidates = [
        {"complaint_id": r["complaint_id"], "text": r["complaint_text"], "summary": r["summary_reference"]}
        for r in rows
    ]

    p_at_1: list[float] = []
    p_at_k: list[float] = []
    r_at_k: list[float] = []
    reciprocal_ranks: list[float] = []

    for query in dup_rows:
        expected_ids = {
            r["complaint_id"]
            for r in rows
            if r["duplicate_group_id"] == query["duplicate_group_id"]
            and r["complaint_id"] != query["complaint_id"]
        }
        matches = find_similar_complaints(
            complaint_id=query["complaint_id"],
            complaint_text=query["complaint_text"],
            candidates=candidates,
            threshold=0.10,
            top_k=k,
        )
        retrieved_list = [m["complaint_id"] for m in matches]
        p_at_1.append(1.0 if retrieved_list and retrieved_list[0] in expected_ids else 0.0)
        hits = len(expected_ids & set(retrieved_list))
        p_at_k.append(hits / k)
        r_at_k.append(hits / len(expected_ids))

        rr = 0.0
        for rank, cid in enumerate(retrieved_list, start=1):
            if cid in expected_ids:
                rr = 1.0 / rank
                break
        reciprocal_ranks.append(rr)

    return {
        "precision_at_1": round(sum(p_at_1) / len(p_at_1), 4),
        "precision_at_k": round(sum(p_at_k) / len(p_at_k), 4),
        "recall_at_k": round(sum(r_at_k) / len(r_at_k), 4),
        "mrr": round(sum(reciprocal_ranks) / len(reciprocal_ranks), 4),
        "k": k,
        "evaluated_queries": len(dup_rows),
    }


def main() -> None:
    with BUNDLE_PATH.open("rb") as f:
        bundle = pickle.load(f)

    dept_model = bundle["department_model"]
    urgency_model = bundle["urgency_model"]

    rows = load_dataset()
    train_rows, test_rows = split_train_test(rows)

    test_texts = [r["complaint_text"] for r in test_rows]
    y_dept_true = [r["category"] for r in test_rows]
    y_urg_true = [r["urgency"] for r in test_rows]

    t0 = time.perf_counter()
    y_dept_pred = dept_model.predict(test_texts)
    y_urg_pred = urgency_model.predict(test_texts)
    total_ms = (time.perf_counter() - t0) * 1000.0
    avg_latency_ms = round(total_ms / max(1, len(test_texts)), 3)

    dept_labels = list(dept_model.classes_)
    urg_labels = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

    dept_metrics = compute_classification_metrics(y_dept_true, y_dept_pred, dept_labels)
    urg_metrics = compute_classification_metrics(y_urg_true, y_urg_pred, urg_labels)
    urg_metrics["critical_recall"] = urg_metrics["per_class_recall"].get("CRITICAL", 0.0)
    dup_metrics = evaluate_duplicate_retrieval(rows, k=3)

    results = {
        "model_version": bundle["model_version"],
        "dataset": "synthetic (200 records)",
        "train_size": len(train_rows),
        "test_size": len(test_rows),
        "avg_inference_latency_ms": avg_latency_ms,
        "department": dept_metrics,
        "urgency": urg_metrics,
        "duplicate_retrieval": dup_metrics,
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")

    md_lines = [
        f"# JANASETU AI Evaluation Report ({results['model_version']})",
        "",
        f"- **Dataset:** {results['dataset']} (Train: {results['train_size']}, Test: {results['test_size']})",
        f"- **Split:** Stratified group-aware 80/20 split (prevents duplicate-pair leakage)",
        f"- **Average Inference Latency:** {avg_latency_ms} ms / complaint",
        "",
        "## Department Classification",
        f"- Accuracy: `{dept_metrics['accuracy']}`",
        f"- Macro Precision: `{dept_metrics['precision_macro']}`",
        f"- Macro Recall: `{dept_metrics['recall_macro']}`",
        f"- Macro F1: `{dept_metrics['macro_f1']}`",
        f"- Police Precision / Recall / F1: `{dept_metrics['per_class_precision'].get('Police')}` / `{dept_metrics['per_class_recall'].get('Police')}` / `{dept_metrics['per_class_f1'].get('Police')}`",
        "",
        "## Urgency Classification",
        f"- Accuracy: `{urg_metrics['accuracy']}`",
        f"- Macro F1: `{urg_metrics['macro_f1']}`",
        f"- Critical Recall: `{urg_metrics['critical_recall']}`",
        "",
        "## Duplicate Retrieval (Top-3)",
        f"- Precision@1: `{dup_metrics['precision_at_1']}`",
        f"- Precision@3: `{dup_metrics['precision_at_k']}`",
        f"- Recall@3: `{dup_metrics['recall_at_k']}`",
        f"- MRR: `{dup_metrics['mrr']}`",
        "",
        "## Known Limitations",
        "- Evaluated on a 200-record synthetic dataset; real-world civic phrasing and regional Tamil dialects will introduce out-of-vocabulary noise.",
        "- Cross-lingual Tamil script vs English duplicate matching is limited with lexical/character TF-IDF alone; dense multilingual embeddings are recommended for production scale.",
    ]
    REPORT_MD.write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
