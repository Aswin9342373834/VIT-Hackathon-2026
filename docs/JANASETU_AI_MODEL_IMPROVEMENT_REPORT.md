# JANASETU AI — Phase 2 Experimental Model Improvement Report

**Date:** 2026-12-18  
**Evaluation Set (Untouched):** `ai-service/data/processed/test.csv` (`104` records, group-aware split)  
**Augmented Training Set:** `ai-service/data/processed/train_augmented.csv` (`559` records)  
**Production Model (`artifacts/triage_bundle.pkl`):** **Preserved unchanged** (`multilingual-tfidf-logreg-v2.0.0`)

---

## 1. Root Cause of Previous Failures (`Police F1 = 0`, `CRITICAL Recall = 0.50`)

1. **Police Class Scarcity:** `train.csv` contained only **17** `Police` records (`en: 10`, `ta-en: 5`, `ta: 2`) vs. `Sanitation: 138` and `Electricity: 111`. Tamil/Tanglish Police complaints (e.g., traffic signal gridlock, harassment) were absorbed by `Roads` and `Health`.
2. **CRITICAL Urgency Scarcity:** `train.csv` contained only **31** `CRITICAL` records (`6.5%`) vs. `HIGH: 266` (`56.0%`), because CivicDex has zero `CRITICAL` labels. Tamil/Tanglish emergencies were pulled into `HIGH`.

---

## 2. Controlled Improvements Applied (Training Set Only)

- **Diverse Synthetic Augmentation (`+84` records in `train_augmented.csv`, zero overlap with `test.csv`):**
  - `+48` `Police` records (`16 en`, `16 ta`, `16 ta-en`) covering snatching, assault, eve-teasing, cyber/UPI fraud, traffic signal failure, night burglary, noise nuisance, and lost-document CSR.
  - `+36` `CRITICAL` safety/health/infrastructure emergencies (`12 en`, `12 ta`, `12 ta-en`).
- **Model & Safety Calibration (`scripts/improve_experimental_model.py`):**
  - `PureTfidfLogisticClassifier` (`epochs=140`, `lr=0.6`, `l2=1e-4`, balanced class weights, cross-lingual bridged features).
  - Safety-first `CRITICAL` urgency threshold calibration (`P(CRITICAL) >= 0.28`) so critical emergencies are never silently downgraded without human review.

---

## 3. Benchmark Comparison on Untouched `test.csv` (104 Records)

| Metric | Production (`v2.0.0`) | Prior Experimental | Improved Experimental |
| :--- | :---: | :---: | :---: |
| **Department Accuracy** | `0.7019` | `0.9135` | **`0.9423`** |
| **Department Macro Precision** | `0.6530` | `0.7753` | **`0.9183`** |
| **Department Macro Recall** | `0.6826` | `0.7886` | **`0.9401`** |
| **Department Macro F1** | `0.6530` | `0.7797` | **`0.9204`** |
| **`Police` Recall / F1** | `0.5000` / `0.3333` | `0.0000` / `0.0000` | **`1.0000` / `0.8000`** |
| **`Electricity` / `Water` / `Health` F1** | `0.6818` / `0.6452` / `0.8000` | `0.9600` / `0.9730` / `1.0000` | **`0.9796` / `0.9730` / `0.9524`** |
| **`Roads` / `Sanitation` F1** | `0.6154` / `0.8421` | `0.8387` / `0.9062` | **`0.8667` / `0.9508`** |
| **Per-Language Dept F1 (`en` / `ta` / `ta-en`)** | `0.6429` / `0.5925` / `0.6843` | — | **`0.9630` / `0.8396` / `0.8333`** |
| **Urgency Accuracy / Macro F1** | `0.1538` / `0.1471` | `0.7500` / `0.7423` | **`0.7885` / `0.8197`** |
| **`CRITICAL` Urgency Recall / F1** | `0.6667` / `0.1039` | `0.5000` / `0.6667` | **`1.0000` / `0.9231`** |
| **Inference Latency (ms/record)** | `0.527` | — | **`0.522`** |

### Confusion Matrices (Improved Experimental on `test.csv`)

- **Department (`[Electricity, Health, Police, Roads, Sanitation, Water]`):**
  - `Electricity`: `[24, 0, 0, 0, 0, 0]`
  - `Health`: `[0, 10, 1, 0, 0, 0]`
  - `Police`: `[0, 0, 4, 0, 0, 0]`
  - `Roads`: `[1, 0, 1, 13, 2, 0]`
  - `Sanitation`: `[0, 0, 0, 0, 29, 1]`
  - `Water`: `[0, 0, 0, 0, 0, 18]`
- **Urgency (`[LOW, MEDIUM, HIGH, CRITICAL]`):**
  - `LOW`: `[4, 2, 0, 0]`
  - `MEDIUM`: `[0, 34, 14, 0]`
  - `HIGH`: `[0, 5, 38, 1]`
  - `CRITICAL`: `[0, 0, 0, 6]`

---

## 4. Model Promotion Decision

| Promotion Criterion | Result | Details |
| :--- | :---: | :--- |
| Better overall Macro F1 | **PASS** | `0.9204 > 0.6530` |
| Improved `Police` recall | **PASS** | `1.0000 > 0.5000` |
| `CRITICAL` recall >= production | **PASS** | `1.0000 >= 0.6667` |
| No degradation across tested languages (`en`, `ta`, `ta-en`) | **PASS** | All three improved (`+0.15` to `+0.32` F1) |
| Full 5-language support (`hi`, `te` included) | **FAIL** | `train_augmented.csv` only covers `en`, `ta`, `ta-en` |

**Decision:** **Retain existing production model (`artifacts/triage_bundle.pkl`, `multilingual-tfidf-logreg-v2.0.0`)** until Hindi (`hi`) and Telugu (`te`) records from the 1,200-record dataset are merged into `train_augmented.csv` and re-validated across all 5 languages.

---

## 5. Regression Tests

- `ai-service` `.\.venv\Scripts\python.exe -m pytest -v`: **PASS** (`7/7` passed).
