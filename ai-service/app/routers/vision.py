from fastapi import APIRouter, Depends

from app.dependencies.auth import verify_internal_token
from app.schemas.vision import (
    BeforeAfterComparisonRequest,
    BeforeAfterComparisonResponse,
    VisualAnalysisRequest,
    VisualAnalysisResponse,
)
from app.services.vision_service import vision_service

router = APIRouter(
    prefix="/triage",
    tags=["vision"],
    dependencies=[Depends(verify_internal_token)],
)


@router.post("/visual-analysis", response_model=VisualAnalysisResponse)
def analyze_visual_evidence(payload: VisualAnalysisRequest) -> VisualAnalysisResponse:
    return vision_service.analyze_visual(payload)


@router.post("/before-after-comparison", response_model=BeforeAfterComparisonResponse)
def compare_before_after_evidence(
    payload: BeforeAfterComparisonRequest,
) -> BeforeAfterComparisonResponse:
    return vision_service.compare_before_after(payload)
