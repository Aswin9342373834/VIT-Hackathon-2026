from fastapi import APIRouter, Depends, HTTPException, status

from app.dependencies.auth import verify_internal_token
from app.schemas.triage import TriageAnalyzeRequest, TriageAnalyzeResponse
from app.services.triage_service import ModelNotLoadedError, triage_service

router = APIRouter(
    prefix="/triage",
    tags=["triage"],
    dependencies=[Depends(verify_internal_token)],
)


@router.post("/analyze", response_model=TriageAnalyzeResponse)
def analyze_complaint(payload: TriageAnalyzeRequest) -> TriageAnalyzeResponse:
    try:
        return triage_service.analyze(payload)
    except ModelNotLoadedError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
