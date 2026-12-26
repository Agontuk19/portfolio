"""Exporting, checking and restoring, with real databases and synthetic content."""

import re
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING

import psycopg
import pytest

import portfolio_api.main  # noqa: F401 -- registers every table
from portfolio_api import tasks
from portfolio_api.backup import (
    EXPORTED_TABLES,
    LEFT_OUT_TABLES,
    BackupError,
    export_name,
    open_export,
    remove_old_exports,
    restore_export,
    write_export,
)
from portfolio_api.modules.media.infrastructure.storage import LocalFolderStorage
from portfolio_api.shared.database import Base

if TYPE_CHECKING:
    from portfolio_api.shared.config import ServerSettings

PASSPHRASE = "synthetic export passphrase"
NOW = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)
CONTENT = ", ".join(EXPORTED_TABLES)


@pytest.fixture
def address(settings: ServerSettings, seed_file: Path) -> str:
    tasks.import_content_file(seed_file, settings)
    return str(settings.database_url).replace("+psycopg", "")


@pytest.fixture
def storage(media_directory: Path) -> LocalFolderStorage:
    return LocalFolderStorage(media_directory)


@pytest.fixture
def export(address: str, storage: LocalFolderStorage, tmp_path: Path) -> Path:
    path = tmp_path / "a.export"
    write_export(address, storage, PASSPHRASE, path, NOW)
    return path


def rows(address: str, query: str) -> list[tuple[object, ...]]:
    with psycopg.connect(address) as connection:
        return connection.execute(query).fetchall()


def test_every_table_is_either_exported_or_left_out_on_purpose() -> None:
    assert sorted(EXPORTED_TABLES + LEFT_OUT_TABLES) == sorted(Base.metadata.tables)


def test_a_lost_database_and_its_files_come_back(
    address: str, export: Path, tmp_path: Path
) -> None:
    before = rows(address, "SELECT * FROM projects ORDER BY id")
    assert before
    with psycopg.connect(address) as connection:
        connection.execute(f"TRUNCATE {CONTENT} CASCADE")
    fresh = tmp_path / "fresh"

    with open_export(export, PASSPHRASE) as opened:
        restore_export(address, LocalFolderStorage(fresh), opened)

    assert rows(address, "SELECT * FROM projects ORDER BY id") == before
    files = rows(address, "SELECT object_name, byte_size FROM media_assets")
    assert files
    for name, size in files:
        assert (fresh / str(name)).stat().st_size == size
    assert [name for (name,) in rows(address, "SELECT event_type FROM audit_events")] == [
        "export_completed",
        "export_restored",
    ]


def test_a_database_with_content_is_never_overwritten(address: str, export: Path) -> None:
    with (
        open_export(export, PASSPHRASE) as opened,
        pytest.raises(BackupError, match="not empty"),
    ):
        restore_export(address, LocalFolderStorage(export.parent), opened)


def test_the_file_reveals_nothing_and_only_its_owner_reads_it(export: Path) -> None:
    data = export.read_bytes()
    assert b"project" not in data
    assert b"manifest" not in data
    assert export.stat().st_mode & 0o777 == 0o600
    assert list(export.parent.glob("*.partial")) == []


@pytest.mark.parametrize("position", [0, 25, 5_000, -1])
def test_any_change_to_the_file_is_noticed(export: Path, position: int) -> None:
    data = bytearray(export.read_bytes())
    data[position] ^= 1
    export.write_bytes(data)
    with pytest.raises(BackupError), open_export(export, PASSPHRASE):
        pass


@pytest.mark.parametrize("keep", [0, 30, 2_000])
def test_a_cut_file_is_refused(export: Path, keep: int) -> None:
    export.write_bytes(export.read_bytes()[:keep])
    with pytest.raises(BackupError), open_export(export, PASSPHRASE):
        pass


def test_a_wrong_or_short_passphrase_is_refused(
    address: str, storage: LocalFolderStorage, export: Path, tmp_path: Path
) -> None:
    with pytest.raises(BackupError, match="wrong"), open_export(export, "something else"):
        pass
    with pytest.raises(BackupError, match="at least 15"):
        write_export(address, storage, "short", tmp_path / "b.export", NOW)


def test_a_missing_file_stops_the_export(
    address: str, media_directory: Path, tmp_path: Path
) -> None:
    next(media_directory.rglob("*.webp")).write_bytes(b"damaged")
    target = tmp_path / "b.export"
    with pytest.raises(BackupError, match="wrong size"):
        write_export(address, LocalFolderStorage(media_directory), PASSPHRASE, target, NOW)
    assert not target.exists()
    assert list(tmp_path.glob("*.partial")) == []


def test_the_newest_four_production_exports_are_kept(tmp_path: Path) -> None:
    names = [export_name(NOW + timedelta(days=day), production=True) for day in range(6)]
    others = [export_name(NOW, production=False), "notes.export", "portfolio-mine.export"]
    for name in (*names, *others):
        (tmp_path / name).touch()

    assert [path.name for path in remove_old_exports(tmp_path)] == [names[1], names[0]]
    assert {path.name for path in tmp_path.iterdir()} == {*names[2:], *others}


def _run(
    monkeypatch: pytest.MonkeyPatch, settings: ServerSettings, hidden: list[str], *command: str
) -> int:
    remaining = iter(hidden)
    monkeypatch.setattr(tasks, "load_settings", lambda: settings)
    monkeypatch.setattr(tasks, "getpass", lambda _: next(remaining))
    monkeypatch.setattr("sys.argv", ["tasks", *command])
    return tasks.main()


def test_the_commands_export_check_and_restore(
    address: str,
    settings: ServerSettings,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    tmp_path: Path,
) -> None:
    folder = tmp_path / "backups"
    exported = ["export-content", "--directory", str(folder)]
    assert _run(monkeypatch, settings, [PASSPHRASE] * 2, *exported) == 0
    [path] = folder.iterdir()
    assert re.fullmatch(r"portfolio-local-\d{8}-\d{6}\.export", path.name)

    assert _run(monkeypatch, settings, [PASSPHRASE], "check-export", str(path)) == 0
    assert "The export is good" in capsys.readouterr().out
    assert (
        rows(address, "SELECT 1 FROM pg_database WHERE datname = 'portfolio_restore_check'") == []
    )

    assert _run(monkeypatch, settings, [PASSPHRASE], "restore-export", str(path)) == 1
    assert "not empty" in capsys.readouterr().err
    with psycopg.connect(address) as connection:
        connection.execute(f"TRUNCATE {CONTENT} CASCADE")
    assert _run(monkeypatch, settings, [PASSPHRASE], "restore-export", str(path)) == 0
    assert rows(address, "SELECT 1 FROM site_profile") == [(1,)]


def test_command_failures_reveal_no_secret(
    settings: ServerSettings,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    tmp_path: Path,
) -> None:
    exported = ["export-content", "--directory", str(tmp_path / "b"), "--production"]
    answers = [PASSPHRASE, "another passphrase"]
    assert _run(monkeypatch, settings, answers, *exported) == 1
    assert "differ" in capsys.readouterr().err

    url = "postgresql://owner:hunter2@127.0.0.1:1/x"
    token = "vercel_blob_rw_store_secret"
    assert _run(monkeypatch, settings, [PASSPHRASE, PASSPHRASE, url, token], *exported) == 1
    output = capsys.readouterr()
    assert "OperationalError" in output.err
    for secret in ("hunter2", "vercel_blob", PASSPHRASE):
        assert secret not in output.err + output.out
    assert _run(monkeypatch, settings, [PASSPHRASE], "check-export", str(tmp_path / "no")) == 1
