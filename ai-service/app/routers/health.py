from fastapi import APIRouter
from app.config import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    settings = get_settings()
    return {
        "success": True,
        "data": {
            "service": "ai-service",
            "appName": settings.app_name,
            "domain": settings.app_domain,
            "status": "ok",
        },
    }
