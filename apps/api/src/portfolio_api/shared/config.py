"""Typed configuration, read once at startup. The only module that reads the environment."""

from pathlib import Path
from typing import Annotated, Literal

from pydantic import PostgresDsn, UrlConstraints
from pydantic_settings import BaseSettings, SettingsConfigDict

type Environment = Literal["local", "ci", "staging", "production"]
type LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR"]
type DatabaseUrl = Annotated[
    PostgresDsn,
    # Hosts hand out plain `postgresql` addresses. The driver is ours to choose.
    UrlConstraints(allowed_schemes=["postgresql", "postgresql+psycopg"]),
]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="PORTFOLIO_",
        env_file=".env",
        extra="ignore",
        frozen=True,
        # Validation errors must never print a value, such as the database password.
        hide_input_in_errors=True,
    )

    environment: Environment
    database_url: DatabaseUrl
    log_level: LogLevel = "INFO"
    # Where images are kept outside Vercel. Deployed environments use Blob storage instead.
    media_directory: Path = Path(".media")

    @property
    def is_deployed(self) -> bool:
        return self.environment in {"staging", "production"}


def load_settings() -> Settings:
    """Read settings from the environment, failing if any is missing or invalid."""
    return Settings.model_validate({})
