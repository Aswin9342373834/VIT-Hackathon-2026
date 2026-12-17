"""Phase 3: Leakage audit, validation-only threshold tuning, 5-language benchmark & safety check."""

from __future__ import annotations

from collections import Counter
import csv
import json
from pathlib import Path
import pickle
import sys
import time

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.ml.pipeline import PureTfidfLogisticClassifier  # noqa: E402
from app.schemas.triage import TriageAnalyzeRequest  # noqa: E402
from app.services.language import detect_language, normalize_complaint_text  # noqa: E402
from app.services.translator import get_translator  # noqa: E402
from app.services.triage_service import TriageService  # noqa: E402
from scripts.evaluate import compute_classification_metrics, compute_per_language_f1  # noqa: E402

PROCESSED_DIR = AI_SERVICE_ROOT / "data" / "processed"
DATA_DIR = AI_SERVICE_ROOT / "data"
PROD_BUNDLE = AI_SERVICE_ROOT / "artifacts" / "triage_bundle.pkl"
OUT_JSON = PROCESSED_DIR / "phase3_validation_results.json"


def load_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def get_text(r: dict[str, str]) -> str:
    return r.get("original_text") or r.get("original_complaint") or r.get("complaint_text") or ""


def get_dept(r: dict[str, str]) -> str:
    return r.get("department") or r.get("category") or ""


def get_urg(r: dict[str, str]) -> str:
    return (r.get("urgency") or "").upper()


def feat_text(r: dict[str, str]) -> str:
    raw = normalize_complaint_text(get_text(r))
    lang = r.get("language") or detect_language(raw)
    if lang == "en":
        return raw
    bridged, _ = get_translator().bridge_to_english(raw, lang)
    return f"{raw} {bridged}".strip()


def predict_urgency_thresh(model: PureTfidfLogisticClassifier, texts: list[str], thresh: float) -> list[str]:
    classes = list(model.classes_)
    crit_idx = classes.index("CRITICAL") if "CRITICAL" in classes else -1
    preds: list[str] = []
    for probs in model.predict_proba(texts):
        best_idx = max(range(len(probs)), key=lambda i: probs[i])
        if crit_idx != -1 and probs[crit_idx] >= thresh:
            preds.append("CRITICAL")
        else:
            preds.append(classes[best_idx])
    return preds


def eval_on_set(
    rows: list[dict[str, str]],
    dept_model: PureTfidfLogisticClassifier,
    urg_model: PureTfidfLogisticClassifier,
    crit_thresh: float | None,
) -> dict:
    x = [feat_text(r) for r in rows]
    yt_d = [get_dept(r) for r in rows]
    yt_u = [get_urg(r) for r in rows]
    d_labels = sorted(set(yt_d))
    u_labels = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

    t0 = time.perf_counter()
    yp_d = dept_model.predict(x)
    yp_u = predict_urgency_thresh(urg_model, x, crit_thresh) if crit_thresh is not None else urg_model.predict(x)
    lat = round(((time.perf_counter() - t0) * 1000.0) / max(1, len(x)), 3)

    dm = compute_classification_metrics(yt_d, yp_d, d_labels)
    um = compute_classification_metrics(yt_u, yp_u, u_labels)
    lang_f1 = compute_per_language_f1(rows, yt_d, yp_d, d_labels)

    # Critical precision
    tp_c = sum(1 for a, b in zip(yt_u, yp_u) if a == "CRITICAL" and b == "CRITICAL")
    fp_c = sum(1 for a, b in zip(yt_u, yp_u) if a != "CRITICAL" and b == "CRITICAL")
    crit_prec = round(tp_c / (tp_c + fp_c), 4) if (tp_c + fp_c) > 0 else 0.0

    return {
        "records": len(rows),
        "department": dm,
        "per_language_dept_f1": lang_f1,
        "urgency": um,
        "critical_recall": um["per_class_recall"]["CRITICAL"],
        "critical_precision": crit_prec,
        "latency_ms_per_record": lat,
    }


def main() -> None:
    train_aug = load_csv(PROCESSED_DIR / "train_augmented.csv")
    val_proc = load_csv(PROCESSED_DIR / "validation.csv")
    test_proc = load_csv(PROCESSED_DIR / "test.csv")

    train_1200 = load_csv(DATA_DIR / "train.csv")
    test_1200 = load_csv(DATA_DIR / "test.csv")

    # 1. Leakage audit on processed splits
    tr_g = {r["duplicate_group_id"] for r in train_aug}
    va_g = {r["duplicate_group_id"] for r in val_proc}
    te_g = {r["duplicate_group_id"] for r in test_proc}
    tr_txt = {normalize_complaint_text(get_text(r)).lower() for r in train_aug}
    te_txt = {normalize_complaint_text(get_text(r)).lower() for r in test_proc}

    # 2. Merge hi & te from data/train.csv ONLY (never touching data/test.csv)
    hi_te_train = [r for r in train_1200 if r["language"] in {"hi", "te"}]
    te1200_txt = {normalize_complaint_text(get_text(r)).lower() for r in test_1200}
    hi_te_safe = [r for r in hi_te_train if normalize_complaint_text(get_text(r)).lower() not in te1200_txt and normalize_complaint_text(get_text(r)).lower() not in te_txt]

    train_5lang = train_aug + [
        {
            "record_id": r["complaint_id"],
            "source": "janasetu_1200_train_hi_te",
            "original_text": r["original_complaint"],
            "normalized_text": r["normalised_text"],
            "english_gloss": r["summary"],
            "language": r["language"],
            "intent": "complaint",
            "original_category": r["department"].lower(),
            "department": r["department"],
            "urgency": r["urgency"].upper(),
            "duplicate_group_id": r["duplicate_group_id"],
        }
        for r in hi_te_safe
    ]

    tr5_txt = {normalize_complaint_text(get_text(r)).lower() for r in train_5lang}
    leakage_audit = {
        "processed_group_disjoint_train_val": tr_g.isdisjoint(va_g),
        "processed_group_disjoint_train_test": tr_g.isdisjoint(te_g),
        "processed_group_disjoint_val_test": va_g.isdisjoint(te_g),
        "processed_text_overlap_train_test": len(tr_txt & te_txt),
        "5lang_text_overlap_with_test_proc": len(tr5_txt & te_txt),
        "5lang_text_overlap_with_test_1200": len(tr5_txt & te1200_txt),
        "hi_te_added_from_train_only": len(hi_te_safe),
    }

    # 3. Train 5-language experimental model on train_5lang
    x_tr5 = [feat_text(r) for r in train_5lang]
    exp5_dept = PureTfidfLogisticClassifier(epochs=140, lr=0.6, l2=1e-4, seed=2026).fit(
        x_tr5, [get_dept(r) for r in train_5lang]
    )
    exp5_urg = PureTfidfLogisticClassifier(epochs=140, lr=0.6, l2=1e-4, seed=2026).fit(
        x_tr5, [get_urg(r) for r in train_5lang]
    )

    # 4. Tune CRITICAL threshold on validation.csv ONLY (never using test.csv)
    x_val = [feat_text(r) for r in val_proc]
    yt_val_u = [get_urg(r) for r in val_proc]
    val_tuning = []
    best_thresh = 0.28
    best_score = -1.0
    for th in (0.20, 0.25, 0.28, 0.30, 0.35):
        yp_vu = predict_urgency_thresh(exp5_urg, x_val, th)
        um = compute_classification_metrics(yt_val_u, yp_vu, ["LOW", "MEDIUM", "HIGH", "CRITICAL"])
        crit_rec = um["per_class_recall"]["CRITICAL"]
        val_tuning.append({"threshold": th, "val_macro_f1": um["macro_f1"], "val_critical_recall": crit_rec})
        # Maximize critical recall first, then macro F1
        score = crit_rec * 2.0 + um["macro_f1"]
        if score > best_score:
            best_score = score
            best_thresh = th

    # 5. Evaluate Production v2.0.0 vs Experimental 5-Lang on BOTH independent test sets
    with PROD_BUNDLE.open("rb") as f:
        prod = pickle.load(f)

    eval_set_a_prod = eval_on_set(test_proc, prod["department_model"], prod["urgency_model"], None)
    eval_set_a_exp5 = eval_on_set(test_proc, exp5_dept, exp5_urg, best_thresh)

    eval_set_b_prod = eval_on_set(test_1200, prod["department_model"], prod["urgency_model"], None)
    eval_set_b_exp5 = eval_on_set(test_1200, exp5_dept, exp5_urg, best_thresh)

    # 6. Safety validation via production TriageService
    svc = TriageService()
    safety_cases = [
        ("SAF-CRIT", "Live high-tension overhead wire snapped near school gate and is sparking on wet road."),
        ("SAF-POL", "Armed chain-snatching and assault occurred near Central Bus Stand."),
        ("SAF-HLTH", "Five confirmed dengue fever cases reported in Ward 8; emergency fogging needed."),
        ("SAF-AMB", "Problem near street corner since yesterday, please check soon."),
        ("SAF-HI", "Ward 4 के पास बिजली का तार टूटकर गीली सड़क पर गिर गया है और चिंगारी निकल रही है।"),
        ("SAF-TE", "Ward 8 లో డెంగ్యూ జ్వరం కేసులు పెరుగుతున్నాయి, వెంటనే ఫాగింగ్ చేయండి."),
    ]
    safety_results = []
    for cid, txt in safety_cases:
        res = svc.analyze(TriageAnalyzeRequest(complaint_id=cid, complaint_text=txt))
        safety_results.append({
            "id": cid,
            "lang": res.detected_language,
            "dept": res.predicted_department,
            "dept_conf": res.department_confidence,
            "urgency": res.predicted_urgency,
            "requires_human_review": res.requires_human_review,
            "reasons": res.human_review_reasons,
        })

    out = {
        "leakage_audit": leakage_audit,
        "validation_threshold_tuning": {"candidates": val_tuning, "selected_threshold": best_thresh},
        "eval_set_a_civicdex_processed_test": {"production_v2": eval_set_a_prod, "experimental_5lang": eval_set_a_exp5},
        "eval_set_b_5lang_1200_test": {"production_v2": eval_set_b_prod, "experimental_5lang": eval_set_b_exp5},
        "safety_validation": safety_results,
    }
    OUT_JSON.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
