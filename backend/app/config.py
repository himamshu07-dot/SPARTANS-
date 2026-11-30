from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "NEXUS COMPUTE"
    DATABASE_URL: str = "sqlite+aiosqlite:///./nexus_compute.db"
    JWT_SECRET: str = "nexus-compute-super-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    PLATFORM_FEE_RATE: float = 0.15  # 15% platform fee, 85% to provider
    SEED_DEMO_DATA: bool = True
    NODE_OFFLINE_TIMEOUT_SECONDS: int = 45


settings = Settings()
