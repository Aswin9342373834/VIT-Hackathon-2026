# JANASETU AI Evaluation Report (baseline-tfidf-logreg-v1.0.0)

- **Dataset:** synthetic (200 records) (Train: 160, Test: 40)
- **Split:** Stratified group-aware 80/20 split (prevents duplicate-pair leakage)
- **Average Inference Latency:** 0.815 ms / complaint

## Department Classification
- Accuracy: `1.0`
- Macro Precision: `1.0`
- Macro Recall: `1.0`
- Macro F1: `1.0`
- Police Precision / Recall / F1: `1.0` / `1.0` / `1.0`

## Urgency Classification
- Accuracy: `0.875`
- Macro F1: `0.884`
- Critical Recall: `1.0`

## Duplicate Retrieval (Top-3)
- Precision@1: `0.9286`
- Precision@3: `0.3333`
- Recall@3: `1.0`
- MRR: `0.9524`

## Known Limitations
- Evaluated on a 200-record synthetic dataset; real-world civic phrasing and regional Tamil dialects will introduce out-of-vocabulary noise.
- Cross-lingual Tamil script vs English duplicate matching is limited with lexical/character TF-IDF alone; dense multilingual embeddings are recommended for production scale.
