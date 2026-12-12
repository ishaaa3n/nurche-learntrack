from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Nurche Teacher Training Management System"
    database_url: str = "postgresql+psycopg://nurche:nurche@localhost:5432/nurche"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
