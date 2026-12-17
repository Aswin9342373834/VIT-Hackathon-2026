import base64
import json
import re
from typing import Any

import httpx

from app.config import get_settings
from app.schemas.vision import (
    BeforeAfterComparisonRequest,
    BeforeAfterComparisonResponse,
    EvidenceImageInput,
    VisualAnalysisRequest,
    VisualAnalysisResponse,
)

try:
    from google import genai
    from google.genai import types as genai_types
except Exception:  # pragma: no cover
    genai = None
    genai_types = None


def _extract_json_block(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL)
    if fenced:
        cleaned = fenced.group(1)
    else:
        brace_match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if brace_match:
            cleaned = brace_match.group(0)
    return json.loads(cleaned)


def _visual_fallback(reason: str, provider: str = "fallback") -> VisualAnalysisResponse:
    summary = "Automated visual assessment could not be completed reliably."
    return VisualAnalysisResponse(
        visual_summary=summary,
        problem_summary=summary,
        visible_observations=["Visual evidence requires manual officer/admin inspection."],
        observed_issues=["Visual evidence requires manual officer/admin inspection."],
        possible_cause="Undetermined from available visual evidence.",
        possible_causes=["Undetermined from available visual evidence."],
        suggested_actions=["Conduct physical site inspection and document findings manually."],
        suggested_solutions=["Conduct physical site inspection and apply departmental SOP."],
        recommended_actions=["Conduct physical site inspection and document findings manually."],
        required_materials_if_identifiable=[],
        visible_safety_concerns=["Verify site safety conditions in person before proceeding."],
        potential_safety_risks=["Verify site safety conditions in person before proceeding."],
        further_inspection_required=True,
        evidence_quality="INSUFFICIENT",
        confidence=0.0,
        requires_human_review=True,
        limitations=reason,
        provider=provider,
    )


def _comparison_fallback(reason: str, provider: str = "fallback") -> BeforeAfterComparisonResponse:
    return BeforeAfterComparisonResponse(
        before_observations=["Manual review of before-work evidence required."],
        after_observations=["Manual review of after-work evidence required."],
        visible_changes=["Unable to verify visual changes automatically."],
        visible_improvements=[],
        remaining_issues=["Requires administrator verification of submitted evidence."],
        comparison_summary="Automated before-and-after comparison could not be completed.",
        apparent_improvement="INSUFFICIENT_EVIDENCE",
        remaining_visible_issues=["Requires administrator verification of submitted evidence."],
        evidence_quality="INSUFFICIENT",
        evidence_sufficiency="INSUFFICIENT",
        confidence=0.0,
        requires_admin_verification=True,
        limitations=reason,
        provider=provider,
    )


class VisionService:
    def _build_visual_prompt(self, payload: VisualAnalysisRequest) -> str:
        loc_line = f"Approved location: {payload.approved_location}\n" if payload.approved_location else ""
        return (
            "You are assisting a municipal grievance officer with an ADVISORY visual inspection.\n"
            f"Department: {payload.department}\n"
            f"Citizen complaint: {payload.complaint_description}\n"
            f"{loc_line}"
            "Strict rules:\n"
            "1. Only report what is visibly present in the provided photographs.\n"
            "2. Clearly distinguish visual observations from assumptions.\n"
            "3. Never claim hidden infrastructure is intact or repaired.\n"
            "4. If images are blurry, dark, ambiguous, or insufficient, set evidence_quality to LOW or INSUFFICIENT and requires_human_review to true.\n"
            "Return ONLY valid JSON with keys:\n"
            "visual_summary (string), observed_issues (array of strings), possible_cause (string), "
            "suggested_actions (array of strings), visible_safety_concerns (array of strings), "
            'evidence_quality ("HIGH"|"MEDIUM"|"LOW"|"INSUFFICIENT"), confidence (number 0..1), '
            "requires_human_review (boolean), limitations (string)."
        )

    def _build_comparison_prompt(self, payload: BeforeAfterComparisonRequest) -> str:
        work_line = f"Reported work performed: {payload.work_performed}\n" if payload.work_performed else ""
        return (
            "You are assisting a municipal administrator comparing BEFORE and AFTER grievance photographs.\n"
            f"Department: {payload.department}\n"
            f"Original complaint: {payload.complaint_description}\n"
            f"{work_line}"
            "Strict rules:\n"
            "1. Compare only what is visibly shown in BEFORE vs AFTER images.\n"
            "2. Do not assume the same exact physical location unless visual landmarks clearly support it.\n"
            "3. Never claim hidden underground/internal infrastructure is repaired.\n"
            "4. Always set requires_admin_verification to true.\n"
            "Return ONLY valid JSON with keys:\n"
            "before_observations (array of strings), after_observations (array of strings), "
            "visible_changes (array of strings), "
            'apparent_improvement ("VISIBLE_IMPROVEMENT"|"PARTIAL_IMPROVEMENT"|"NO_CLEAR_IMPROVEMENT"|"INSUFFICIENT_EVIDENCE"|"HUMAN_REVIEW_REQUIRED"), '
            "remaining_visible_issues (array of strings), "
            'evidence_sufficiency ("SUFFICIENT"|"PARTIAL"|"INSUFFICIENT"), '
            "confidence (number 0..1), requires_admin_verification (boolean), limitations (string)."
        )

    def _call_openai_vision(
        self, prompt: str, images: list[EvidenceImageInput], api_key: str, model: str
    ) -> dict[str, Any]:
        content: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
        for img in images:
            content.append({"type": "text", "text": f"[Image label: {img.label}, file: {img.filename}]"})
            content.append(
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{img.mime_type};base64,{img.base64_data}"},
                }
            )
        response = httpx.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": content}],
                "temperature": 0.2,
                "max_tokens": 900,
            },
            timeout=30.0,
        )
        response.raise_for_status()
        data = response.json()
        raw_text = data["choices"][0]["message"]["content"]
        return _extract_json_block(raw_text)

    def _call_gemini_vision(
        self, prompt: str, images: list[EvidenceImageInput], api_key: str, model: str
    ) -> dict[str, Any]:
        if genai is None or genai_types is None:
            raise RuntimeError("google-genai SDK is not available")
        client = genai.Client(api_key=api_key)
        parts: list[Any] = [prompt]
        for img in images:
            parts.append(f"[Image label: {img.label}, file: {img.filename}]")
            parts.append(
                genai_types.Part.from_bytes(
                    data=base64.b64decode(img.base64_data),
                    mime_type=img.mime_type,
                )
            )
        response = client.models.generate_content(model=model, contents=parts)
        return _extract_json_block(response.text or "")

    def _invoke_provider(self, prompt: str, images: list[EvidenceImageInput]) -> tuple[dict[str, Any], str]:
        settings = get_settings()
        if settings.openai_api_key.strip():
            parsed = self._call_openai_vision(
                prompt, images, settings.openai_api_key.strip(), settings.openai_vision_model
            )
            return parsed, f"openai:{settings.openai_vision_model}"
        if settings.gemini_api_key.strip():
            parsed = self._call_gemini_vision(
                prompt, images, settings.gemini_api_key.strip(), settings.gemini_model
            )
            return parsed, f"gemini:{settings.gemini_model}"
        raise RuntimeError("No vision API key configured (OPENAI_API_KEY or GEMINI_API_KEY)")

    def analyze_visual(self, payload: VisualAnalysisRequest) -> VisualAnalysisResponse:
        if not payload.images:
            return _visual_fallback(
                "No visual photographs were provided for inspection.",
                provider="validation",
            )

        prompt = self._build_visual_prompt(payload)
        try:
            parsed, provider = self._invoke_provider(prompt, payload.images)
            quality = str(parsed.get("evidence_quality", "LOW")).upper()
            if quality not in {"HIGH", "MEDIUM", "LOW", "INSUFFICIENT"}:
                quality = "LOW"
            confidence = float(parsed.get("confidence", 0.5))
            confidence = max(0.0, min(1.0, confidence))
            requires_review = bool(parsed.get("requires_human_review", True)) or quality in {
                "LOW",
                "INSUFFICIENT",
            }
            summary = str(parsed.get("problem_summary") or parsed.get("visual_summary") or "Visual inspection completed.")
            observed = [str(x) for x in (parsed.get("visible_observations") or parsed.get("observed_issues") or [])]
            causes = [str(x) for x in (parsed.get("possible_causes") or ([parsed["possible_cause"]] if parsed.get("possible_cause") else []))]
            solutions = [str(x) for x in (parsed.get("suggested_solutions") or parsed.get("suggested_actions") or [])]
            rec_actions = [str(x) for x in (parsed.get("recommended_actions") or solutions)]
            materials = [str(x) for x in (parsed.get("required_materials_if_identifiable") or [])]
            risks = [str(x) for x in (parsed.get("potential_safety_risks") or parsed.get("visible_safety_concerns") or [])]
            return VisualAnalysisResponse(
                visual_summary=summary,
                problem_summary=summary,
                visible_observations=observed,
                observed_issues=observed,
                possible_cause=causes[0] if causes else "Requires field verification.",
                possible_causes=causes,
                suggested_actions=rec_actions,
                suggested_solutions=solutions,
                recommended_actions=rec_actions,
                required_materials_if_identifiable=materials,
                visible_safety_concerns=risks,
                potential_safety_risks=risks,
                further_inspection_required=bool(parsed.get("further_inspection_required", True)),
                evidence_quality=quality,  # type: ignore[arg-type]
                confidence=confidence,
                requires_human_review=requires_review,
                limitations=str(
                    parsed.get(
                        "limitations",
                        "Visual analysis reflects only visible surface conditions in submitted photographs.",
                    )
                ),
                provider=provider,
            )
        except Exception as exc:
            return _visual_fallback(f"Vision provider unavailable or returned invalid response: {exc}")

    def compare_before_after(
        self, payload: BeforeAfterComparisonRequest
    ) -> BeforeAfterComparisonResponse:
        if not payload.before_images or not payload.after_images:
            return _comparison_fallback(
                "Both BEFORE and AFTER photographs are required for automated visual comparison.",
                provider="validation",
            )

        prompt = self._build_comparison_prompt(payload)
        combined = [*payload.before_images, *payload.after_images]
        try:
            parsed, provider = self._invoke_provider(prompt, combined)
            label = str(parsed.get("apparent_improvement", "HUMAN_REVIEW_REQUIRED")).upper()
            if label not in {
                "VISIBLE_IMPROVEMENT",
                "PARTIAL_IMPROVEMENT",
                "NO_CLEAR_IMPROVEMENT",
                "INSUFFICIENT_EVIDENCE",
                "HUMAN_REVIEW_REQUIRED",
            }:
                label = "HUMAN_REVIEW_REQUIRED"
            sufficiency = str(parsed.get("evidence_sufficiency", "PARTIAL")).upper()
            if sufficiency not in {"SUFFICIENT", "PARTIAL", "INSUFFICIENT"}:
                sufficiency = "PARTIAL"
            confidence = max(0.0, min(1.0, float(parsed.get("confidence", 0.5))))
            improvements = [str(x) for x in (parsed.get("visible_improvements") or parsed.get("visible_changes") or [])]
            rem_issues = [str(x) for x in (parsed.get("remaining_issues") or parsed.get("remaining_visible_issues") or [])]
            comp_summary = str(parsed.get("comparison_summary") or f"Assessment: {label}.")
            ev_quality = "HIGH" if sufficiency == "SUFFICIENT" else ("MEDIUM" if sufficiency == "PARTIAL" else "INSUFFICIENT")
            return BeforeAfterComparisonResponse(
                before_observations=[str(x) for x in (parsed.get("before_observations") or [])],
                after_observations=[str(x) for x in (parsed.get("after_observations") or [])],
                visible_changes=improvements,
                visible_improvements=improvements,
                remaining_issues=rem_issues,
                comparison_summary=comp_summary,
                apparent_improvement=label,  # type: ignore[arg-type]
                remaining_visible_issues=rem_issues,
                evidence_quality=ev_quality,  # type: ignore[arg-type]
                evidence_sufficiency=sufficiency,  # type: ignore[arg-type]
                confidence=confidence,
                requires_admin_verification=True,
                limitations=str(
                    parsed.get(
                        "limitations",
                        "Comparison is advisory only; admin verification is mandatory before closure.",
                    )
                ),
                provider=provider,
            )
        except Exception as exc:
            return _comparison_fallback(
                f"Vision comparison provider unavailable or returned invalid response: {exc}"
            )


vision_service = VisionService()
