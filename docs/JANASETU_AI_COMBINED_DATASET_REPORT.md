# JANASETU AI — Combined Multilingual Dataset Report

**Date:** 2026-12-18  
**Sources (Unmodified):**
- `ai-service/data/external/civicdex/civicdex_adapted.csv` (660 records)
- `ai-service/data/complaints_200_backup.csv` (200 records)

**Processed Outputs (`ai-service/data/processed/`):**
- `combined_all.csv` (736 records, including 53 `unknown` department rows)
- `combined_6dept.csv` (683 records mapped to the 6 JANASETU AI departments)
- `train.csv` (475 records), `validation.csv` (104 records), `test.csv` (104 records)
- `dataset_summary.json`, `combined_evaluation.json`

---

## 1. Record Counts Before & After Filtering

| Stage | Count | Notes |
| :--- | :---: | :--- |
| `civicdex_adapted.csv` (raw) | 660 | Original external file preserved unchanged |
| Non-grievance intents removed | -124 | `status_query: 68`, `information_request: 28`, `application_help: 21`, `document_help: 7` |
| CivicDex grievance intents retained (`complaint`, `follow_up`, `escalation`) | 536 | Original Tamil, Tanglish, Code-Mixed, and English preserved |
| JANASETU 200-record synthetic dataset retained | +200 | Preserves `Police` (25) and `CRITICAL` urgency examples |
| **Combined All (`combined_all.csv`)** | **736** | Includes 53 `unknown` department rows (`certificates`, `transport`, `welfare`) |
| **Combined 6-Department (`combined_6dept.csv`)** | **683** | Used for 6-department group-aware train/val/test splitting |

---

## 2. Label Mappings

- **CivicDex Category → JANASETU Department:**
  - `water_supply` → `Water`
  - `roads` → `Roads`
  - `electricity`, `street_lighting` → `Electricity`
  - `sanitation`, `drainage` → `Sanitation`
  - `public_health` → `Health`
  - `certificates`, `transport`, `welfare` → `unknown` (excluded from 6-dept splits, preserved in `combined_all.csv`)
- **Department Distribution (`combined_all.csv`):** `Sanitation: 198`, `Electricity: 159`, `Water: 117`, `Roads: 112`, `Health: 72`, `Police: 25`, `unknown: 53`.
- **Urgency Distribution (`combined_6dept.csv`):** `HIGH: 357`, `MEDIUM: 253`, `CRITICAL: 42`, `LOW: 31` (CivicDex `low`/`medium`/`high` preserved directly without inventing `CRITICAL`).
- **Language Distribution (`combined_6dept.csv`):** `ta: 400`, `ta-en: 126`, `en: 157`.

---

## 3. Duplicate Analysis & Group-Aware Split Statistics

- **Exact Normalized Duplicates Grouped:** `9`
- **Near-Duplicate Merges (Jaccard ≥ 0.80):** `42`
- **Multi-Record Duplicate Groups:** `43` groups (`99` records total)
- **Group-Aware 70/15/15 Splits (`combined_6dept.csv`):**
  - `train.csv`: `475`
  - `validation.csv`: `104`
  - `test.csv`: `104`
  - **Duplicate Group Leakage:** `false` (strictly disjoint `duplicate_group_id` sets across all 3 splits)

---

## 4. Evaluation Comparison (Production vs. Experimental Combined Model)

Evaluated on `ai-service/data/processed/test.csv` (`104` records, **production `artifacts/triage_bundle.pkl` NOT replaced**):

| Metric | Existing Production (`v2.0.0`) | Experimental Combined Model |
| :--- | :---: | :---: |
| **Department Accuracy** | `0.7019` | **`0.9135`** |
| **Department Macro F1** | `0.6530` | **`0.7797`** |
| `Water` / `Roads` / `Electricity` F1 | `0.6452` / `0.6154` / `0.6818` | `0.9730` / `0.8387` / `0.9600` |
| `Sanitation` / `Health` F1 | `0.8421` / `0.8000` | `0.9062` / `1.0000` |
| **`Police` F1** | **`0.3333`** | **`0.0000`** *(class imbalance)* |
| **Urgency Accuracy / Macro F1** | `0.1538` / `0.1471` | **`0.7500` / `0.7423`** |
| **`CRITICAL` Urgency Recall** | **`0.6667`** | **`0.5000`** |

### Decision: Production Model Preserved
Although the experimental combined model improves overall CivicDex department accuracy (`0.7019 → 0.9135`), it degrades **`Police` F1 (`0.3333 → 0.0000`)** and **`CRITICAL` urgency recall (`0.6667 → 0.5000`)** due to class imbalance (`Police` = 25/683, `CRITICAL` = 42/683) and omits Hindi/Telugu. Therefore, **`artifacts/triage_bundle.pkl` was NOT replaced**.

---

## 5. Regression Tests

- `ai-service` `.\.venv\Scripts\python.exe -m pytest -v`: **PASS** (`7/7` passed in `0.92s`).
