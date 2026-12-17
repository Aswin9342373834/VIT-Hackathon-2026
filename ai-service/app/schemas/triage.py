from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator


class SimilarComplaintCandidate(BaseModel):
    complaint_id: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=5000)
    summary: str | None = None
    department: str | None = None
    reference_id: str | None = None


class TriageAnalyzeRequest(BaseModel):
    complaint_id: str = Field(min_length=1, max_length=100)
    complaint_text: str = Field(min_length=5, max_length=5000)
    department_hint: str | None = Field(default=None, max_length=60)
    existing_complaints: list[SimilarComplaintCandidate] = Field(default_factory=list, max_length=200)
    similarity_threshold: float = Field(default=0.25, ge=0.0, le=1.0)

    @field_validator("complaint_text")
    @classmethod
    def must_have_non_whitespace(cls, value: str) -> str:
        stripped = " ".join(value.strip().split())
        if len(stripped) < 5:
            raise ValueError("complaint_text must contain at least 5 non-whitespace characters")
        return stripped


class DepartmentAlternative(BaseModel):
    department: str
    confidence: float


class SimilarComplaintMatch(BaseModel):
    complaint_id: str
    similarity_score: float
    summary: str
    match_explanation: str
    department: str | None = None
    reference_id: str | None = None


class TriageAnalyzeResponse(BaseModel):
    complaint_id: str
    predicted_department: str
    department_confidence: float
    department_alternatives: list[DepartmentAlternative]
    predicted_urgency: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    urgency_confidence: float
    summary: str
    detected_language: str = "en"
    translated_text: str | None = None
    similar_complaints: list[SimilarComplaintMatch]
    explanation: str
    urgency_explanation: str
    requires_human_review: bool
    human_review_reasons: list[str]
    model_version: str
    processing_time_ms: float
