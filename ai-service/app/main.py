from fastapi import FastAPI
from app.config import get_settings
from app.routers.health import router as health_router
from app.routers.internal import router as internal_router
from app.routers.triage import router as triage_router
from app.routers.vision import router as vision_router

settings = get_settings()
app = FastAPI(title=f"{settings.app_name} AI Service", version="0.1.0")
app.include_router(health_router)
app.include_router(internal_router)
app.include_router(triage_router)
app.include_router(vision_router)
