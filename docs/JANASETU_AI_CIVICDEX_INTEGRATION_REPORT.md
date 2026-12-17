# JANASETU AI — CivicDex Dataset Inspection & Integration Report

**Date:** 2026-12-18  
**Files Inspected (Unmodified):**
- `ai-service/data/external/civicdex/civicdex_adapted.csv`
- `ai-service/data/external/civicdex/civicdex_main.csv`

---

## 1. Columns & Record Counts

Both files share the exact same **14 columns** and have **0 missing values**:
- **Columns:** `request_id`, `raw_text`, `normalized_text`, `english_gloss`, `language_type`, `intent`, `category`, `department`, `urgency`, `severity`, `locality`, `district`, `source_type`, `split`
- **Record Counts:**
  - `civicdex_adapted.csv`: **660 records** (`205.83 KB`) — `train: 540`, `val: 60`, `test: 60`
  - `civicdex_main.csv`: **600 records** (`193.05 KB`) — `train: 480`, `val: 60`, `test: 60`
- **Source Breakdown:**
  - `civicdex_adapted.csv`: `synthetic_realistic: 499`, `synthetic: 95`, `real: 66`
  - `civicdex_main.csv`: `synthetic_realistic: 446`, `synthetic: 92`, `real: 62`

---

## 2. Language Distribution (`language_type` & Script Analysis)

| Language Label | `civicdex_adapted.csv` (660) | `civicdex_main.csv` (600) |
| :--- | :---: | :---: |
| `tamil` | 487 | 487 |
| `tanglish` | 83 | 74 |
| `code_mixed` | 39 | 39 |
| `english` | 51 | 0 |

- **Unicode Script Check on `raw_text`:** Both files contain **334** records with Tamil script (`\u0B80-\u0BFF`) and **326** (`adapted`) / **266** (`main`) Latin-script records (meaning ~153 records labeled `tamil` are Romanized/transliterated in `raw_text`). Neither file contains Hindi (`hi`) or Telugu (`te`).

---

## 3. Intent, Category & Department Labels

- **Intent (7 classes):**
  - `civicdex_adapted.csv`: `complaint: 390`, `follow_up: 118`, `status_query: 68`, `information_request: 28`, `escalation: 28`, `application_help: 21`, `document_help: 7`
  - `civicdex_main.csv`: `complaint: 352`, `follow_up: 115`, `status_query: 66`, `escalation: 25`, `information_request: 23`, `application_help: 16`, `document_help: 3`
- **Departments (9 classes) & Categories (10 classes):**
  - `civicdex_adapted.csv` departments: `Electricity Department: 134` (`electricity: 70` + `street_lighting: 64`), `Water Supply Department: 93`, `Sanitation Department: 91`, `Roads Department: 81`, `Drainage Department: 75`, `Revenue Department: 73` (`certificates`), `Public Health Department: 49`, `Transport Department: 41`, `Welfare Department: 23`.

---

## 4. Relevance to JANASETU AI's 6 Departments

| JANASETU AI Department | CivicDex Mapped Department / Category | `civicdex_adapted.csv` Exact Label Count | Keyword-Relevant Rows (`adapted` / `main`) |
| :--- | :--- | :---: | :---: |
| **Water** | `Water Supply Department` (`water_supply`) | 93 | 116 / 103 |
| **Roads** | `Roads Department` (`roads`) | 81 | 244 / 218 |
| **Electricity** | `Electricity Department` (`electricity` + `street_lighting`) | 134 | 137 / 125 |
| **Sanitation** | `Sanitation Department` (`sanitation`) + `Drainage Department` (`drainage`) | 91 (+ 75 Drainage) | 177 / 160 |
| **Health** | `Public Health Department` (`public_health`) | 49 | 65 / 56 |
| **Police** | *(Not present as a department)* | 0 | 6 / 4 |

- **Non-JANASETU Departments in CivicDex:** `Revenue Department` (`73`), `Transport Department` (`41`), `Welfare Department` (`23`).

---

## 5. Duplicates & Missing Values

- **Missing Values:** `0` across all 14 columns in both CSVs.
- **Exact `raw_text` Duplicates:** `10` in `civicdex_adapted.csv`, `9` in `civicdex_main.csv`.

---

## 6. Urgency Labels

- **Urgency (`urgency`) and Severity (`severity`) exist in both files:**
  - `civicdex_adapted.csv`: `high: 287`, `medium: 280`, `low: 93` (**no `critical` label**)
  - `civicdex_main.csv`: `high: 261`, `medium: 257`, `low: 82` (**no `critical` label**)

---

## 7. Recommendation for JANASETU AI

**Recommended Dataset:** **`civicdex_adapted.csv` (660 records)** is more suitable for JANASETU AI because it is a strict superset of `civicdex_main.csv` that adds **51 English** and **9 Tanglish** records, includes `english_gloss`, `normalized_text`, `department`, and `urgency`, and has 0 missing values.

### Required Mapping / Filtering Before Training Integration
1. **Filter to Civic Grievance Intents:** Keep `complaint`, `escalation`, and `follow_up` (excluding `status_query`, `information_request`, `application_help`, `document_help` unless building an intent router).
2. **Department Mapping:** Map `Water Supply Department` → `Water`, `Roads Department` → `Roads`, `Electricity Department` → `Electricity`, `Sanitation Department` + `Drainage Department` → `Sanitation`, `Public Health Department` → `Health`; exclude `Revenue` / `Welfare` / `Transport` (or handle separately) and supplement **Police**, **Hindi**, and **Telugu** from JANASETU AI's own dataset.
3. **Urgency Mapping:** Map `low`/`medium`/`high` → `LOW`/`MEDIUM`/`HIGH` and retain JANASETU AI's `CRITICAL` examples (since CivicDex lacks a `critical` class).
