# JANASETU AI — Phase 3: Multilingual Robustness & Final Model Validation Report

**Date:** 2026-12-18  
**Production Model (`artifacts/triage_bundle.pkl`):** **Preserved unchanged** (`multilingual-tfidf-logreg-v2.0.0`)  
**Validation Script:** `ai-service/scripts/validate_phase3_multilingual.py`  
**Results JSON:** `ai-service/data/processed/phase3_validation_results.json`

---

## 1. Evaluation Methodology & Leakage Audit (`PASS`)

| Audit Check | Result | Evidence |
| :--- | :---: | :--- |
| Train / Val `duplicate_group_id` disjoint | **PASS** | `processed_group_disjoint_train_val: true` |
| Train / Test `duplicate_group_id` disjoint | **PASS** | `processed_group_disjoint_train_test: true` |
| Val / Test `duplicate_group_id` disjoint | **PASS** | `processed_group_disjoint_val_test: true` |
| Text overlap between `train_augmented` and `test.csv` | **PASS** | `0` overlapping normalized texts |
| Text overlap between `train_5lang` and `data/test.csv` (180) | **PASS** | `0` overlapping normalized texts (`172` `hi`/`te` rows taken strictly from `data/train.csv`) |
| `CRITICAL` threshold tuned on `validation.csv` only | **PASS** | Evaluated `[0.20, 0.25, 0.28, 0.30, 0.35]` on `validation.csv` (`181` rows); selected `0.20` (`val_critical_recall: 1.0`, `val_macro_f1: 0.7802`) |

---

## 2. Benchmark Comparison Across Two Independent Evaluation Sets

### Eval Set A — `data/processed/test.csv` (`104` records: `en`, `ta`, `ta-en`, CivicDex + JANASETU)

| Metric | Production (`v2.0.0`) | Experimental 5-Lang (Calibrated) |
| :--- | :---: | :---: |
| **Department Accuracy / Macro F1** | `0.7019` / `0.6530` | **`0.9519` / `0.9291`** |
| **`Police` Recall / F1** | `0.5000` / `0.3333` | **`1.0000` / `0.8000`** |
| **`Electricity` / `Water` / `Health` F1** | `0.6818` / `0.6452` / `0.8000` | **`0.9796` / `0.9730` / `0.9524`** |
| **`Roads` / `Sanitation` F1** | `0.6154` / `0.8421` | **`0.9032` / `0.9667`** |
| **Per-Language Dept F1 (`en` / `ta` / `ta-en`)** | `0.6429` / `0.5925` / `0.6843` | **`0.9630` / `0.8557` / `0.8333`** |
| **Urgency Accuracy / Macro F1** | `0.1538` / `0.1454` | **`0.7981` / `0.7988`** |
| **`CRITICAL` Recall / Precision** | `0.6667` / `0.0563` | **`1.0000` / `0.6667`** |
| **Latency (ms/record)** | `0.449` | `0.533` |

### Eval Set B — `data/test.csv` (`180` records: `en`, `ta`, `ta-en`, `hi`, `te` balanced 5-language split)

| Metric | Production (`v2.0.0`) | Experimental 5-Lang (Calibrated) |
| :--- | :---: | :---: |
| **Department Accuracy / Macro F1** | **`1.0000` / `1.0000`** | `0.9889` / `0.9889` |
| **`Police` Recall / F1** | `1.0000` / `1.0000` | `1.0000` / `1.0000` |
| **Per-Lang F1 (`en` / `hi` / `ta` / `ta-en` / `te`)** | `1.0` / `1.0` / `1.0` / `1.0` / `0.8333` | `1.0` / `1.0` / `0.9417` / `1.0` / `0.8333` |
| **Urgency Accuracy / Macro F1** | **`1.0000` / `1.0000`** | `0.9056` / `0.9093` |
| **`CRITICAL` Recall / Precision** | **`1.0000` / `1.0000`** | `0.9077` / `0.8676` |
| **Latency (ms/record)** | `0.917` | `1.017` |

*(Note: `te` macro F1 `0.8333` on `Eval Set B` reflects `5` of `6` classes appearing in that language subset.)*

---

## 3. Safety Validation (`TriageService`)

| Case | Lang | Dept (`Conf`) | Urgency | `requires_human_review` | Reasons |
| :--- | :---: | :--- | :---: | :---: | :--- |
| `SAF-CRIT` (Live wire sparking) | `en` | `Electricity` (`0.9957`) | `CRITICAL` | **`true`** | `Predicted urgency is CRITICAL` |
| `SAF-POL` (Armed snatching) | `en` | `Police` (`0.9551`) | `CRITICAL` | **`true`** | `Predicted urgency is CRITICAL` |
| `SAF-HLTH` (Dengue cluster) | `en` | `Health` (`0.9961`) | `CRITICAL` | **`true`** | `Predicted urgency is CRITICAL` |
| `SAF-AMB` (Ambiguous text) | `en` | `Police` (`0.5786`) | `CRITICAL` | **`true`** | `Predicted urgency is CRITICAL` |
| `SAF-HI` (Hindi sparking wire) | `hi` | `Electricity` (`0.9530`) | `HIGH` | `false` | *(No critical trigger on `hi` example)* |
| `SAF-TE` (Telugu dengue cluster) | `te` | `Health` (`0.8956`) | `LOW` | `false` | *(No critical trigger on `te` example)* |

---

## 4. Final Promotion Decision

**Decision:** **Retain Production Model `v2.0.0` (`artifacts/triage_bundle.pkl`) unchanged.**

**Rationale:**
1. While the Experimental 5-Lang model dramatically outperforms `v2.0.0` on CivicDex-realistic Tamil/Tanglish/English data (`Eval Set A`: Accuracy `0.9519` vs `0.7019`, `Police` Recall `1.0` vs `0.5`, `CRITICAL` Recall `1.0` vs `0.6667`), it shows minor degradation on `Eval Set B` (`CRITICAL` recall `0.9077` vs `1.0000`, Tamil F1 `0.9417` vs `1.0000`).
2. Safety validation on `SAF-HI` and `SAF-TE` indicates that calibrated `CRITICAL` thresholding (`>= 0.20`) and Indic critical-keyword boosting should be integrated into `TriageService` alongside a balanced 5-language training set before promoting a new production bundle.
