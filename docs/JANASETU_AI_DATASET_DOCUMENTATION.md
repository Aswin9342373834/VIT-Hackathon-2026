# JANASETU AI — Synthetic Citizen Grievance Dataset Documentation

**Problem Statement:** VIT Chennai – HackNorth Polar Edition (PS 1.3 – Petition Triage Engine for Citizen Grievances)  
**Dataset Type:** Synthetic, reproducible, zero-PII (`SEED = 2026`)  
**Generator:** `ai-service/data/export_hackathon_dataset.py` (backed by `ai-service/data/generate_dataset.py`)

---

## Generated Files (`ai-service/data/`)

| File | Description | Records |
| :--- | :--- | :---: |
| `ai-service/data/synthetic_grievances.csv` | Full 1,200-record multilingual dataset (UTF-8 CSV) | 1,200 |
| `ai-service/data/synthetic_grievances.json` | Full 1,200-record multilingual dataset (JSON) | 1,200 |
| `ai-service/data/train.csv` | Stratified group-aware training split (~70%) | 839 |
| `ai-service/data/validation.csv` | Stratified group-aware validation split (~15%) | 181 |
| `ai-service/data/test.csv` | Stratified group-aware test split (~15%) | 180 |
| `ai-service/data/dataset_statistics.json` | Verified counts and split leakage check | — |
| `ai-service/data/complaints_200_backup.csv` | Preserved original 200-record baseline dataset | 200 |

---

## Schema

- `complaint_id`: Synthetic identifier (`SYN-0001` – `SYN-1200`)
- `original_complaint`: Original citizen petition preserving native script / code-mixed wording
- `language`: `en`, `ta`, `ta-en`, `hi`, `te`
- `normalised_text`: Unicode NFKC-normalized, lowercased text
- `department`: `Water`, `Roads`, `Electricity`, `Sanitation`, `Health`, `Police`
- `urgency`: `Low`, `Medium`, `High`, `Critical`
- `summary`: Concise English reference summary
- `duplicate_group_id`: Shared `DUP-*` group ID for intentional cross-lingual/paraphrased duplicate pairs; `UNQ-*` for singletons
- `urgency_reason`: Triage rationale for the assigned urgency label

---

## Validated Distributions (`dataset_statistics.json`)

- **Departments (200 each = 1,200):** `Water: 200`, `Roads: 200`, `Electricity: 200`, `Sanitation: 200`, `Health: 200`, `Police: 200`
- **Languages (240 each = 1,200):** `en: 240`, `ta: 240`, `ta-en: 240`, `hi: 240`, `te: 240`
- **Urgency:** `Critical: 440`, `High: 280`, `Medium: 240`, `Low: 240`
- **Duplicate Groups:** `150` multi-record duplicate groups (`300` records) + `900` unique singletons
- **Split Leakage Check:** `group_leakage_detected: false` (`train`, `validation`, and `test` have strictly disjoint `duplicate_group_id` sets)
