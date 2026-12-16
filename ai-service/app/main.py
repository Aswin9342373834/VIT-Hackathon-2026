from fastapi import FastAPI
from app.config import get_settings
from app.routers.health import router as health_router

settings = get_settings()
app = FastAPI(title=f"{settings.app_name} AI Service", version="0.1.0")
app.include_router(health_router)
