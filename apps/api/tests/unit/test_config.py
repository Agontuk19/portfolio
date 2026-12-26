import pytest
from pydantic import ValidationError

from portfolio_api.shared.config import (
    ServerSettings,
    Settings,
    load_server_settings,
    load_settings,
)


def test_missing_settings_stop_startup(
    monkeypatch: pytest.MonkeyPatch, tmp_path_factory: pytest.TempPathFactory
) -> None:
    monkeypatch.chdir(tmp_path_factory.mktemp("no-env-file"))
    monkeypatch.delenv("PORTFOLIO_ENVIRONMENT", raising=False)
    monkeypatch.delenv("PORTFOLIO_DATABASE_URL", raising=False)

    with pytest.raises(ValidationError, match="database_url"):
        load_settings()


def test_invalid_database_url_is_rejected_without_revealing_it() -> None:
    values = {"environment": "local", "database_url": "mysql://user:hunter2@localhost/db"}

    with pytest.raises(ValidationError) as failure:
        Settings.model_validate(values)

    assert "hunter2" not in str(failure.value)


_DEPLOYED = {
    "environment": "production",
    "database_url": "postgresql://user@localhost/db",
    "totp_secret": "A" * 32,
    "address_hash_key": "a" * 32,
    "cron_secret": "b" * 32,
}


def test_deployed_api_accepts_its_own_secrets() -> None:
    assert ServerSettings.model_validate(_DEPLOYED).is_deployed


@pytest.mark.parametrize("name", ["totp_secret", "address_hash_key", "cron_secret"])
def test_deployed_api_refuses_to_start_with_a_published_secret(
    name: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv(f"PORTFOLIO_{name.upper()}", raising=False)
    monkeypatch.delenv(name.upper(), raising=False)
    values = {key: value for key, value in _DEPLOYED.items() if key != name}

    with pytest.raises(ValidationError, match=name.upper()):
        ServerSettings.model_validate(values)


def test_weak_totp_secret_is_refused_without_revealing_it() -> None:
    with pytest.raises(ValidationError, match="160 bits") as failure:
        ServerSettings.model_validate(_DEPLOYED | {"totp_secret": "SHORTSECRET"})

    assert "SHORTSECRET" not in str(failure.value)


def test_vercel_variable_names_are_read(monkeypatch: pytest.MonkeyPatch) -> None:
    for name, value in _DEPLOYED.items():
        prefix = "" if name == "cron_secret" else "PORTFOLIO_"
        monkeypatch.setenv(prefix + name.upper(), value)

    settings = load_server_settings()

    assert settings.cron_secret.get_secret_value() == "b" * 32
    assert settings.totp_secret.get_secret_value() == "A" * 32
