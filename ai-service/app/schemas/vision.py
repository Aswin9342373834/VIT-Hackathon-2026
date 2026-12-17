from typing import Literal, Optional
from pydantic import BaseModel, Field


class EvidenceImageInput(BaseModel):
    filename: str
    mime_type: str
    base64_data: str = Field(..., min_length=1)
    label: Literal["CITIZEN", "BEFORE", "AFTER"] = "BEFORE"


class VisualAnalysisRequest(BaseModel):
    complaint_id: str
    complaint_description: str = Field(..., min_length=3)
    department: str = Field(..., min_length=2)
    approved_location: Optional[str] = None
    images: list[EvidenceImageInput] = Field(default_factory=list, max_length=6)


class VisualAnalysisResponse(BaseModel):
    visual_summary: str
    problem_summary: str = ""
    visible_observations: list[str] = Field(default_factory=list)
    observed_issues: list[str]
    possible_cause: str
    possible_causes: list[str] = Field(default_factory=list)
    suggested_actions: list[str]
    suggested_solutions: list[str] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    required_materials_if_identifiable: list[str] = Field(default_factory=list)
    visible_safety_concerns: list[str]
    potential_safety_risks: list[str] = Field(default_factory=list)
    further_inspection_required: bool = True
    evidence_quality: Literal["HIGH", "MEDIUM", "LOW", "INSUFFICIENT"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    requires_human_review: bool
    limitations: str
    provider: str
    advisory_notice: str = (
        "Advisory AI visual assessment only. Not an authoritative engineering inspection."
    )


ComparisonAssessmentLabel = Literal[
    "VISIBLE_IMPROVEMENT",
    "PARTIAL_IMPROVEMENT",
    "NO_CLEAR_IMPROVEMENT",
    "INSUFFICIENT_EVIDENCE",
    "HUMAN_REVIEW_REQUIRED",
]


class BeforeAfterComparisonRequest(BaseModel):
    complaint_id: str
    complaint_description: str = Field(..., min_length=3)
    department: str = Field(..., min_length=2)
    work_performed: Optional[str] = None
    before_images: list[EvidenceImageInput] = Field(default_factory=list, max_length=6)
    after_images: list[EvidenceImageInput] = Field(default_factory=list, max_length=6)


class BeforeAfterComparisonResponse(BaseModel):
    before_observations: list[str]
    after_observations: list[str]
    visible_changes: list[str]
    visible_improvements: list[str] = Field(default_factory=list)
    remaining_issues: list[str] = Field(default_factory=list)
    comparison_summary: str = ""
    apparent_improvement: ComparisonAssessmentLabel
    remaining_visible_issues: list[str]
    evidence_quality: Literal["HIGH", "MEDIUM", "LOW", "INSUFFICIENT"] = "MEDIUM"
    evidence_sufficiency: Literal["SUFFICIENT", "PARTIAL", "INSUFFICIENT"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    requires_admin_verification: bool = True
    limitations: str
    provider: str
    advisory_notice: str = (
        "Advisory before-and-after comparison only. Admin retains final verification authority."
    )
