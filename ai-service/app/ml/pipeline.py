"""Pure-Python TF-IDF (word + char_wb n-grams) + Multinomial Logistic Regression.

Implemented in pure Python (no C-extension DLLs) so it runs reliably under strict
Windows Application Control policies while remaining fully trainable and deterministic.
"""

from __future__ import annotations

from collections import Counter
import math
import random
import re

WORD_RE = re.compile(r"[^\W_]+", re.UNICODE)


def extract_ngrams(text: str) -> list[str]:
    lowered = text.lower().strip()
    words = WORD_RE.findall(lowered)

    feats: list[str] = []
    # Word 1-grams and 2-grams
    for w in words:
        feats.append(f"w:{w}")
    for i in range(len(words) - 1):
        feats.append(f"w2:{words[i]}_{words[i + 1]}")

    # Character n-grams (3 to 5) with word boundaries for Tamil-English transliteration
    for w in words:
        padded = f" {w} "
        for n in (3, 4, 5):
            if len(padded) >= n:
                for i in range(len(padded) - n + 1):
                    feats.append(f"c{n}:{padded[i : i + n]}")
    return feats


class PureTfidfLogisticClassifier:
    """Trainable TF-IDF + L2-regularized Multinomial Logistic Regression."""

    def __init__(self, epochs: int = 140, lr: float = 0.6, l2: float = 1e-4, seed: int = 2026) -> None:
        self.epochs = epochs
        self.lr = lr
        self.l2 = l2
        self.seed = seed
        self.vocab: dict[str, int] = {}
        self.idf: list[float] = []
        self.classes_: list[str] = []
        self.weights: list[list[float]] = []
        self.bias: list[float] = []

    def _vectorize(self, text: str) -> dict[int, float]:
        counts = Counter(extract_ngrams(text))
        vec: dict[int, float] = {}
        norm_sq = 0.0
        for feat, cnt in counts.items():
            idx = self.vocab.get(feat)
            if idx is None:
                continue
            val = (1.0 + math.log(cnt)) * self.idf[idx]
            vec[idx] = val
            norm_sq += val * val

        if norm_sq > 0.0:
            inv_norm = 1.0 / math.sqrt(norm_sq)
            for idx in vec:
                vec[idx] *= inv_norm
        return vec

    def fit(self, texts: list[str], labels: list[str]) -> "PureTfidfLogisticClassifier":
        n_docs = len(texts)
        doc_freq: Counter[str] = Counter()
        for t in texts:
            doc_freq.update(set(extract_ngrams(t)))

        self.vocab = {feat: idx for idx, feat in enumerate(sorted(doc_freq.keys()))}
        self.idf = [
            math.log((1.0 + n_docs) / (1.0 + doc_freq[feat])) + 1.0
            for feat in sorted(doc_freq.keys())
        ]

        self.classes_ = sorted(set(labels))
        n_classes = len(self.classes_)
        n_feats = len(self.vocab)
        class_to_idx = {c: i for i, c in enumerate(self.classes_)}

        # Balanced class weights
        label_counts = Counter(labels)
        class_weights = {
            class_to_idx[c]: n_docs / (n_classes * count)
            for c, count in label_counts.items()
        }

        self.weights = [[0.0] * n_feats for _ in range(n_classes)]
        self.bias = [0.0] * n_classes

        vectors = [self._vectorize(t) for t in texts]
        y_indices = [class_to_idx[y] for y in labels]

        rng = random.Random(self.seed)
        order = list(range(n_docs))

        for epoch in range(self.epochs):
            rng.shuffle(order)
            step_lr = self.lr / (1.0 + 0.015 * epoch)
            for i in order:
                x = vectors[i]
                y_true = y_indices[i]
                w_sample = class_weights[y_true]

                logits = [
                    self.bias[c] + sum(self.weights[c][idx] * val for idx, val in x.items())
                    for c in range(n_classes)
                ]
                max_logit = max(logits)
                exps = [math.exp(l - max_logit) for l in logits]
                sum_exps = sum(exps)
                probs = [e / sum_exps for e in exps]

                for c in range(n_classes):
                    target = 1.0 if c == y_true else 0.0
                    grad = (probs[c] - target) * w_sample
                    self.bias[c] -= step_lr * grad
                    w_c = self.weights[c]
                    for idx, val in x.items():
                        w_c[idx] -= step_lr * (grad * val + self.l2 * w_c[idx])

        return self

    def predict_proba(self, texts: list[str]) -> list[list[float]]:
        out: list[list[float]] = []
        n_classes = len(self.classes_)
        for t in texts:
            x = self._vectorize(t)
            logits = [
                self.bias[c] + sum(self.weights[c][idx] * val for idx, val in x.items())
                for c in range(n_classes)
            ]
            max_logit = max(logits)
            exps = [math.exp(l - max_logit) for l in logits]
            sum_exps = sum(exps)
            out.append([e / sum_exps for e in exps])
        return out

    def predict(self, texts: list[str]) -> list[str]:
        probs_list = self.predict_proba(texts)
        return [
            self.classes_[max(range(len(probs)), key=lambda idx: probs[idx])]
            for probs in probs_list
        ]


def build_classifier_pipeline(seed: int = 2026) -> PureTfidfLogisticClassifier:
    return PureTfidfLogisticClassifier(seed=seed)


def explain_prediction(
    pipeline: PureTfidfLogisticClassifier, text: str, predicted_label: str, top_k: int = 4
) -> str:
    """Return top contributing word n-grams for the predicted class."""
    if predicted_label not in pipeline.classes_:
        return "Prediction derived from combined text features."

    class_idx = pipeline.classes_.index(predicted_label)
    w_c = pipeline.weights[class_idx]
    vec = pipeline._vectorize(text)
    inv_vocab = {idx: feat for feat, idx in pipeline.vocab.items()}

    scored: list[tuple[float, str]] = []
    for idx, val in vec.items():
        feat = inv_vocab[idx]
        if not feat.startswith("w:") and not feat.startswith("w2:"):
            continue
        contrib = val * w_c[idx]
        if contrib > 0:
            clean_term = feat.split(":", 1)[1].replace("_", " ")
            scored.append((contrib, clean_term))

    scored.sort(reverse=True, key=lambda item: item[0])
    top_terms = [term for _, term in scored[:top_k]]
    if not top_terms:
        return f"Predicted '{predicted_label}' from character and subword patterns."

    return f"Predicted '{predicted_label}' driven by key terms: {', '.join(top_terms)}."
