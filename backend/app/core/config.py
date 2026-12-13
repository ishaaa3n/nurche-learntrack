from pathlib import Path
from secrets import token_urlsafe

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Nurche Teacher Training Management System"
    database_url: str = "postgresql+psycopg://nurche:nurche@localhost:5432/nurche"
    jwt_secret_key: SecretStr = SecretStr(token_urlsafe(48))
    jwt_access_token_expire_minutes: int = 30
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    upload_dir: Path = Path("uploads")

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
