"""Core triage inference service combining ML classifiers, extractive summary, and similarity."""

from __future__ import annotations

from pathlib import Path
import pickle
import time
from typing import Any

from app.ml.pipeline import explain_prediction
from app.schemas.triage import (
    DepartmentAlternative,
    SimilarComplaintMatch,
    TriageAnalyzeRequest,
    TriageAnalyzeResponse,
)
from app.services.language import detect_language, normalize_complaint_text
from app.services.similarity import find_similar_complaints
from app.services.summarizer import extractive_summarize
from app.services.translator import get_translator

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_BUNDLE_PATH = AI_SERVICE_ROOT / "artifacts" / "triage_bundle.pkl"
LOW_CONFIDENCE_THRESHOLD = 0.55
AMBIGUOUS_MARGIN_THRESHOLD = 0.12


class ModelNotLoadedError(RuntimeError):
    """Raised when trained ML artifacts are missing or cannot be loaded."""


class TriageService:
    def __init__(self, bundle_path: Path = DEFAULT_BUNDLE_PATH) -> None:
        self.bundle_path = bundle_path
        self._bundle: dict[str, Any] | None = None

    def load_bundle(self) -> dict[str, Any]:
        if self._bundle is not None:
            return self._bundle
        if not self.bundle_path.exists():
            raise ModelNotLoadedError(
                f"Trained model bundle not found at {self.bundle_path}. Run scripts/train.py first."
            )
        with self.bundle_path.open("rb") as f:
            self._bundle = pickle.load(f)
        return self._bundle

    def reset_bundle(self) -> None:
        self._bundle = None

    def analyze(self, req: TriageAnalyzeRequest) -> TriageAnalyzeResponse:
        started = time.perf_counter()
        bundle = self.load_bundle()

        dept_model = bundle["department_model"]
        urgency_model = bundle["urgency_model"]
        model_version = str(bundle.get("model_version", "unknown"))

        norm_text = normalize_complaint_text(req.complaint_text)
        detected_lang = detect_language(norm_text)
        bridged_text, _bridge_method = get_translator().bridge_to_english(norm_text, detected_lang)
        translated_text = bridged_text if detected_lang != "en" else None
        feature_text = f"{norm_text} {bridged_text}".strip() if detected_lang != "en" else norm_text

        dept_probs = dept_model.predict_proba([feature_text])[0]
        dept_classes = list(dept_model.classes_)
        dept_ranked = sorted(
            zip(dept_classes, [float(p) for p in dept_probs]),
            key=lambda item: item[1],
            reverse=True,
        )
        predicted_dept, dept_conf = dept_ranked[0]
        second_dept_conf = dept_ranked[1][1] if len(dept_ranked) > 1 else 0.0

        urg_probs = urgency_model.predict_proba([feature_text])[0]
        urg_classes = list(urgency_model.classes_)
        urg_ranked = sorted(
            zip(urg_classes, [float(p) for p in urg_probs]),
            key=lambda item: item[1],
            reverse=True,
        )
        predicted_urgency, urg_conf = urg_ranked[0]

        dept_explanation = explain_prediction(dept_model, feature_text, predicted_dept)
        urg_explanation = explain_prediction(urgency_model, feature_text, predicted_urgency)
        summary = extractive_summarize(norm_text)

        candidates = [
            {
                "complaint_id": c.complaint_id,
                "text": c.text,
                "summary": c.summary or "",
                "department": c.department or "",
                "reference_id": c.reference_id or "",
            }
            for c in req.existing_complaints
        ]
        raw_matches = find_similar_complaints(
            complaint_id=req.complaint_id,
            complaint_text=req.complaint_text,
            candidates=candidates,
            threshold=req.similarity_threshold,
            top_k=5,
        )
        similar_matches = [SimilarComplaintMatch(**m) for m in raw_matches]

        review_reasons: list[str] = []
        if predicted_urgency == "CRITICAL":
            review_reasons.append("Predicted urgency is CRITICAL")
        if dept_conf < LOW_CONFIDENCE_THRESHOLD:
            review_reasons.append("Low department classification confidence")
        if urg_conf < LOW_CONFIDENCE_THRESHOLD:
            review_reasons.append("Low urgency prediction confidence")
        if (dept_conf - second_dept_conf) < AMBIGUOUS_MARGIN_THRESHOLD:
            review_reasons.append("Ambiguous top-2 department probability margin")
        if similar_matches:
            review_reasons.append("Potential duplicate/similar complaints detected for review")

        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)

        return TriageAnalyzeResponse(
            complaint_id=req.complaint_id,
            predicted_department=predicted_dept,
            department_confidence=round(dept_conf, 4),
            department_alternatives=[
                DepartmentAlternative(department=d, confidence=round(c, 4))
                for d, c in dept_ranked[:3]
            ],
            predicted_urgency=predicted_urgency,
            urgency_confidence=round(urg_conf, 4),
            summary=summary,
            detected_language=detected_lang,
            translated_text=translated_text,
            similar_complaints=similar_matches,
            explanation=dept_explanation,
            urgency_explanation=urg_explanation,
            requires_human_review=len(review_reasons) > 0,
            human_review_reasons=review_reasons,
            model_version=model_version,
            processing_time_ms=elapsed_ms,
        )


triage_service = TriageService()
