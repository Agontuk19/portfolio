import pytest
from pydantic import ValidationError

from portfolio_api.shared.config import Settings, load_settings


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
