"""Typed configuration, read once at startup. The only module that reads the environment."""

import re
from pathlib import Path
from typing import Annotated, Literal, Self

from pydantic import Field, PostgresDsn, SecretStr, UrlConstraints, model_validator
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


# Published on purpose, for development and tests only. Deployed environments refuse them.
DEVELOPMENT_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"  # noqa: S105 -- see above
_DEVELOPMENT_KEY = "local-development-only-not-a-secret"
_TOTP_SECRET = re.compile(r"[A-Z2-7]{32,}")


class ServerSettings(Settings):
    """What only the running API needs. Migrations and owner commands do without."""

    totp_secret: SecretStr = SecretStr(DEVELOPMENT_TOTP_SECRET)
    # Keys the hashes that replace visitors' addresses.
    address_hash_key: SecretStr = Field(default=SecretStr(_DEVELOPMENT_KEY), min_length=32)
    # Named by Vercel, which sends it with each scheduled call.
    cron_secret: SecretStr = Field(
        default=SecretStr(_DEVELOPMENT_KEY), min_length=32, validation_alias="cron_secret"
    )

    @model_validator(mode="after")
    def _check_secrets(self) -> Self:
        if not _TOTP_SECRET.fullmatch(self.totp_secret.get_secret_value()):
            raise ValueError("The TOTP secret must be base32 text of at least 160 bits.")
        published = {
            "PORTFOLIO_TOTP_SECRET": (self.totp_secret, DEVELOPMENT_TOTP_SECRET),
            "PORTFOLIO_ADDRESS_HASH_KEY": (self.address_hash_key, _DEVELOPMENT_KEY),
            "CRON_SECRET": (self.cron_secret, _DEVELOPMENT_KEY),
        }
        missing = [name for name, (value, known) in published.items() if value == SecretStr(known)]
        if self.is_deployed and missing:
            raise ValueError(f"Set {', '.join(missing)} in deployed environments.")
        return self


def load_settings() -> Settings:
    """Read settings from the environment, failing if any is missing or invalid."""
    return Settings.model_validate({})


def load_server_settings() -> ServerSettings:
    """Like `load_settings`, including the secrets of the running API."""
    return ServerSettings.model_validate({})
