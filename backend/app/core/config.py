from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AI-Native Content Management System"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # Supabase (Managed DB, Auth, Storage, PostgREST API)
    SUPABASE_URL: str = "https://placeholder-project.supabase.co"
    SUPABASE_ANON_KEY: str = "placeholder-anon-key"
    SUPABASE_SERVICE_ROLE_KEY: str = "placeholder-service-role-key"
    SUPABASE_JWT_SECRET: str = "placeholder-jwt-secret"
    SUPABASE_STORAGE_MEDIA_BUCKET: str = "media"
    SUPABASE_STORAGE_DOCS_BUCKET: str = "documents"

    # Direct DB (Optional for Alembic/AsyncPG direct migrations if configured)
    DATABASE_URL: str = ""
    DATABASE_SYNC_URL: str = ""

    # JWT & Authentication Configuration (Strict 24-Hour Token Lifecycle)
    JWT_SECRET_KEY: str = "dev-insecure-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # Exactly 24 hours (1440 min = 86,400 sec)
    JWT_EXPIRATION_HOURS: int = 24

    @property
    def access_token_expire_seconds(self) -> int:
        """Token lifetime in seconds (24 hours = 86,400 seconds)."""
        return self.ACCESS_TOKEN_EXPIRE_MINUTES * 60

    # Gemini & Google ADK
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL_FAST: str = "gemini-3.5-flash-lite"
    GEMINI_MODEL_PRO: str = "gemini-3.5-flash"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_DIMENSIONS: int = 768

    # Local Storage fallback
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_MB: int = 20

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173"

    # Rate Limiting
    RATE_LIMIT_DEFAULT: str = "120/minute"
    RATE_LIMIT_AI: str = "30/minute"
    RATE_LIMIT_AUTH: str = "20/minute"

    # Observability (Langfuse / Phoenix)
    OBSERVABILITY_PROVIDER: str = "phoenix"
    PHOENIX_ENABLED: bool = True
    PHOENIX_COLLECTOR_ENDPOINT: str = "http://localhost:6006/v1/traces"
    PHOENIX_PROJECT_NAME: str = "ai-native-cms"
    LANGFUSE_PUBLIC_KEY: str = ""
    LANGFUSE_SECRET_KEY: str = ""
    LANGFUSE_HOST: str = "https://cloud.langfuse.com"

    # FastMCP Server
    MCP_TRANSPORT: str = "streamable-http"
    MCP_HOST: str = "127.0.0.1"
    MCP_PORT: int = 8001

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache()
def get_settings() -> Settings:
    return Settings()
