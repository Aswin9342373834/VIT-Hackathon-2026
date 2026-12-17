from fastapi import APIRouter, Depends
from app.dependencies.auth import verify_internal_token

router = APIRouter(
    prefix="/internal",
    tags=["internal"],
    dependencies=[Depends(verify_internal_token)],
)


@router.get("/verify")
def verify_internal_auth() -> dict:
    return {
        "success": True,
        "data": {
            "service": "ai-service",
            "authenticated": True,
        },
    }
