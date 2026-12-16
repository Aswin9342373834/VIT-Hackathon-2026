from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "HackathonApp"
    app_domain: str = "general"
    port: int = 8000

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_embedding_model: str = "text-embedding-004"

    mongodb_uri: str = ""
    mongodb_db_name: str = "hackathon_db"
    internal_service_token: str = ""


def get_settings() -> Settings:
    return Settings()
