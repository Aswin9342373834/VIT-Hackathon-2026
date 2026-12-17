# JANASETU AI — Multilingual AI Engine Upgrade Report

**Date:** 2026-12-18  
**Workspace:** `VIT-Hackathon-2026`  
**Service:** `ai-service/` (Python `3.14.6`, FastAPI `0.168.1`)  
**Host Hardware:** 12 CPU cores, 16.4 GB RAM, NVIDIA GeForce RTX 3050 Laptop GPU (4096 MiB VRAM)

---

## 1. Environment & Platform Constraints (Observed)

- **PyTorch / Hugging Face C-Extension Constraint:** Installing and importing `torch` (`2.16.0`) on this Windows host failed at import time due to host OS policy:
  `ImportError: DLL load failed while importing _C: An Application Control policy has blocked this file.`
- **Impact on Model Selection:** Local PyTorch execution of `IndicBERT`/`IndicBERTv2`, `IndicTrans2`, `multilingual-e5`, and `paraphrase-multilingual-MiniLM-L12-v2` could not run locally on this machine without bypassing Windows Application Control (which was intentionally not bypassed).
- **Production Architecture Applied:** Built lazy-loaded, cached adapters (`app/services/language.py`, `app/services/translator.py`, `app/services/similarity.py`) with `try/except (ImportError, OSError)` CPU fallbacks to the upgraded pure-Python multilingual engine (`multilingual-tfidf-logreg-v2.0.0`) so the service runs deterministically on CPU with zero blocked DLLs and zero required external APIs.

---

## 2. Dataset Statistics (Phase 1)

- **Generator:** `ai-service/data/generate_dataset.py` (`SEED = 2026`, synthetic, zero PII).
- **Total Records:** `1,200` (Train: `960`, Held-out Test: `240` via stratified group-aware 80/20 split on `duplicate_group_id`).
- **Department Distribution:** `Water: 200`, `Roads: 200`, `Electricity: 200`, `Sanitation: 200`, `Health: 200`, `Police: 200`.
- **Language Distribution:** `en: 240`, `ta: 240`, `ta-en: 240`, `hi: 240`, `te: 240`.
- **Urgency Distribution:** `CRITICAL: 440`, `HIGH: 280`, `MEDIUM: 240`, `LOW: 240`.
- **Duplicate Groups:** `150` cross-lingual paraphrased duplicate pairs (`300` duplicate records total; `68` duplicate queries in held-out test split).

---

## 3. Models Evaluated & Integrated

| Capability | Target / Evaluated | Integrated Production Implementation | Status |
| :--- | :--- | :--- | :--- |
| **Language Detection** | Unicode script + code-mix | `detect_language()` in `app/services/language.py` (`en`, `ta`, `ta-en`, `hi`, `te`) | **INTEGRATED (CPU)** |
| **Department & Urgency Classification** | `IndicBERTv2` vs. Multilingual TF-IDF + LogReg | `multilingual-tfidf-logreg-v2.0.0` (NFKC + cross-lingual bridged word 1-2 & char_wb 3-5 TF-IDF + Logistic Regression); `IndicBERTv2` local PyTorch blocked by OS policy | **INTEGRATED (v2.0.0) / BLOCKED (PyTorch)** |
| **Translation / Bridging** | `IndicTrans2` | `IndicTranslator` in `app/services/translator.py` (lazy `IndicTrans2` hook + deterministic `civic-lexicon-bridge` preserving `original_complaint` and outputting `translated_text`) | **INTEGRATED (Bridge Fallback) / BLOCKED (PyTorch)** |
| **Duplicate Detection** | `multilingual-e5` / `MiniLM-L12-v2` vs. Cross-Lingual Hybrid TF-IDF | `find_similar_complaints()` in `app/services/similarity.py` (cross-lingual ASCII concept + locality TF-IDF hybrid; `department` & `reference_id` preserved) | **INTEGRATED (Cross-Lingual Hybrid) / BLOCKED (PyTorch)** |

---

## 4. Benchmark Comparison (Held-Out Group-Aware Test Split: 240 Records)

Source: `ai-service/reports/evaluation_results.json`

| Metric | Raw Baseline (v1.0.0 on 1,200) | Upgraded Multilingual (v2.0.0) |
| :--- | :---: | :---: |
| **Department Accuracy** | `1.0000` | `1.0000` |
| **Department Macro Precision / Recall / F1** | `1.0000` / `1.0000` / `1.0000` | `1.0000` / `1.0000` / `1.0000` |
| **Per-Department F1** (`Water`, `Roads`, `Electricity`, `Sanitation`, `Health`, `Police`) | `1.0000` each | `1.0000` each |
| **Per-Language F1** (`en`, `ta`, `ta-en`, `hi`, `te`) | `1.0000` each | `1.0000` each |
| **Urgency Accuracy / Macro F1** | `1.0000` / `1.0000` | `1.0000` / `1.0000` |
| **Critical Urgency Recall** | `1.0000` | `1.0000` |
| **Duplicate Precision@1** (68 cross-lingual queries) | `0.0147` *(before ASCII concept filter)* | `0.1765` |
| **Duplicate Precision@3** | `0.0196` *(before ASCII concept filter)* | `0.0980` |
| **Duplicate Recall@3** | `0.0588` *(before ASCII concept filter)* | `0.2941` |
| **Duplicate MRR** | `0.0343` *(before ASCII concept filter)* | `0.2255` |
| **Mean Inference Latency** | — | `1.211 ms / record` |
| **Model Bundle Size / Peak Load Memory** | — | `0.78 MB` / `3.868 MB` |

*(Note: Department and urgency achieve `1.0000` on the synthetic benchmark because synthetic scenarios have clean class separation; real-world citizen text will have higher lexical overlap and noise.)*

---

## 5. Automated Regression & Compatibility Tests

- **AI Service (`pytest -v`):** `7/7` passed (health, internal auth, English triage, Tamil & code-mixed, duplicate detection, invalid inputs & missing model 503, and Hindi/Telugu + cross-lingual duplicate retrieval).
- **Backend (`npm test`):** `6/6` passed (verifies Node.js Zod validation and MongoDB persistence remain 100% compatible with the upgraded `TriageAnalyzeResponse` including `detected_language` and `translated_text`).

---

## 6. Limitations & Remaining Work

1. **Windows Application Control Blocks `torch._C`:** Local PyTorch inference (`IndicBERTv2`, `IndicTrans2`, `multilingual-e5`, `MiniLM-L12-v2`) requires either a Linux/Docker container or signed PyTorch binaries permitted by host policy.
2. **Cross-Lingual Duplicate Retrieval:** Offline lexicon-bridged TF-IDF improved cross-lingual `Recall@3` from `0.0588` to `0.2941` (`MRR` `0.0343` → `0.2255`), but dense multilingual embeddings (`intfloat/multilingual-e5-small`) in a Linux container are expected to raise cross-lingual `Recall@3` substantially higher.
3. **Model Licenses (for Docker/Linux deployment):** `IndicBERTv2` / `IndicTrans2` (MIT, AI4Bharat), `multilingual-e5-small` (MIT), `paraphrase-multilingual-MiniLM-L12-v2` (Apache-2.0). Recommended minimum container spec for transformer models: 4 vCPU, 8–16 GB RAM (or 4 GB+ VRAM GPU).
