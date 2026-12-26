"""The command that creates the administrator account."""

from typing import TYPE_CHECKING

import psycopg
import pyotp
import pytest

from portfolio_api import provision, tasks

if TYPE_CHECKING:
    from collections.abc import Callable
    from pathlib import Path

    from portfolio_api.shared.config import ServerSettings

EMAIL = "Owner@example.test"
PASSWORD = "correct horse battery staple"


@pytest.fixture
def answer(monkeypatch: pytest.MonkeyPatch) -> Callable[..., None]:
    def prepare(hidden: list[str], codes: Callable[[], str] = lambda: "") -> None:
        remaining = iter(hidden)
        monkeypatch.setattr(provision, "getpass", lambda _: next(remaining))
        monkeypatch.setattr(
            "builtins.input", lambda prompt: EMAIL if "Email" in prompt else codes()
        )

    return prepare


def _accounts(settings: ServerSettings) -> list[tuple[object, ...]]:
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        return connection.execute("SELECT email FROM admin_users").fetchall()


def test_local_account_and_reset(
    settings: ServerSettings,
    answer: Callable[..., None],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(provision, "load_settings", lambda: settings)

    def run(*flags: str) -> int:
        answer([PASSWORD, PASSWORD])
        monkeypatch.setattr("sys.argv", ["tasks", "set-admin-account", *flags])
        return tasks.main()

    assert run() == 0
    assert _accounts(settings) == [("owner@example.test",)]
    assert run() == 1
    assert "--reset" in capsys.readouterr().err
    assert run("--reset") == 0


@pytest.mark.parametrize(
    ("hidden", "message"),
    [
        (["short"], "characters"),
        ([PASSWORD, "something else"], "differ"),
    ],
)
def test_bad_passwords_stop_before_anything_is_created(
    answer: Callable[..., None],
    capsys: pytest.CaptureFixture[str],
    hidden: list[str],
    message: str,
) -> None:
    answer(hidden)

    assert provision.run_provisioning(lambda *_: None, production=True, reset=False) == 1
    assert message in capsys.readouterr().err


@pytest.mark.parametrize("reset", [False, True])
def test_production_hands_over_a_secret_that_both_devices_confirmed(
    settings: ServerSettings,
    answer: Callable[..., None],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    tmp_path: Path,
    reset: bool,
) -> None:
    secret = pyotp.random_base32()
    handed_over: dict[str, str] = {}
    entered = iter(["wrong", pyotp.TOTP(secret).now(), pyotp.TOTP(secret).now(), ""])
    monkeypatch.setattr("pyotp.random_base32", lambda: secret)
    # The real command verifies TLS, which the test server does not offer.
    monkeypatch.setattr(provision, "Settings", lambda **_: settings)
    answer([PASSWORD, PASSWORD, str(settings.database_url)], lambda: next(entered))

    def hand_over(name: str, value: str) -> None:
        handed_over[name] = value

    assert provision.run_provisioning(hand_over, production=True, reset=reset) == 0

    assert handed_over["PORTFOLIO_TOTP_SECRET"] == secret
    assert ("CRON_SECRET" in handed_over) != reset
    assert ("PORTFOLIO_ADDRESS_HASH_KEY" in handed_over) != reset
    assert len(_accounts(settings)) == 1
    assert PASSWORD not in capsys.readouterr().out


def test_failure_does_not_reveal_the_address(
    answer: Callable[..., None], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(provision, "_set_up_second_factor", lambda *_, **__: None)
    answer([PASSWORD, PASSWORD, "postgresql://owner:hunter2@127.0.0.1:1/x"])

    assert provision.run_provisioning(lambda *_: None, production=True, reset=False) == 1

    output = capsys.readouterr()
    assert "OperationalError" in output.err
    assert "hunter2" not in output.err + output.out
