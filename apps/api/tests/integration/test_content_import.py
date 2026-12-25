import json
import shutil
from typing import TYPE_CHECKING

import psycopg
import pytest

from portfolio_api import tasks
from portfolio_api.modules.media.public import InvalidDocumentError, InvalidImageError
from portfolio_api.tasks import import_content_file

if TYPE_CHECKING:
    from pathlib import Path

    from portfolio_api.shared.config import Settings


@pytest.fixture
def content_file(tmp_path: Path, seed_file: Path) -> Path:
    """A copy of the seed, which a test may edit."""
    folder = tmp_path / "content"
    shutil.copytree(seed_file.parent, folder)
    return folder / seed_file.name


def _edit(file: Path, change: dict[str, object]) -> None:
    file.write_text(json.dumps(json.loads(file.read_text()) | change))


def _rows(settings: Settings, query: str) -> list[tuple[object, ...]]:
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        return connection.execute(query).fetchall()


def test_importing_twice_changes_nothing(settings: Settings, content_file: Path) -> None:
    import_content_file(content_file, settings)
    before = _rows(settings, "SELECT slug, published_at FROM projects ORDER BY slug")

    import_content_file(content_file, settings)

    assert _rows(settings, "SELECT slug, published_at FROM projects ORDER BY slug") == before
    assert _rows(
        settings, "SELECT content_type, count(*) FROM media_assets GROUP BY 1 ORDER BY 1"
    ) == [
        ("application/pdf", 1),
        ("image/webp", 5),
    ]


def test_content_missing_from_the_file_is_removed(settings: Settings, content_file: Path) -> None:
    import_content_file(content_file, settings)
    seed = json.loads(content_file.read_text())

    _edit(
        content_file,
        {"projects": seed["projects"][:1], "skills": seed["skills"][:3], "experiences": []},
    )
    import_content_file(content_file, settings)

    for table in ("experiences", "experience_events", "experience_event_photos"):
        assert _rows(settings, f"SELECT count(*) FROM {table}") == [(0,)]  # noqa: S608 -- fixed names
    assert _rows(settings, "SELECT slug FROM projects") == [("example-chat-assistant",)]
    assert _rows(settings, "SELECT count(*) FROM skills") == [(3,)]


def test_a_failure_part_way_through_changes_nothing(settings: Settings, content_file: Path) -> None:
    # The profile and its portrait are written first, then the second cover fails.
    (content_file.parent / "images" / "cover-two.png").write_text("not an image")

    with pytest.raises(InvalidImageError):
        import_content_file(content_file, settings)

    for table in ("site_profile", "media_assets", "projects", "skills"):
        assert _rows(settings, f"SELECT count(*) FROM {table}") == [(0,)]  # noqa: S608 -- fixed names


def test_publishing_later_sets_the_publication_date_once(
    settings: Settings, content_file: Path
) -> None:
    import_content_file(content_file, settings)
    seed = json.loads(content_file.read_text())
    seed["projects"][2]["published"] = True

    _edit(content_file, {"projects": seed["projects"]})
    import_content_file(content_file, settings)
    first = _rows(settings, "SELECT published_at FROM projects WHERE slug = 'example-draft'")
    seed["projects"][2]["published"] = False
    _edit(content_file, {"projects": seed["projects"]})
    import_content_file(content_file, settings)

    after = _rows(
        settings, "SELECT status, published_at FROM projects WHERE slug = 'example-draft'"
    )
    assert first[0][0] is not None
    assert after == [("draft", first[0][0])]


def test_the_command_reports_invalid_content_without_changing_anything(
    settings: Settings,
    content_file: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    seed = json.loads(content_file.read_text())
    seed["projects"][0]["repository_url"] = "http://insecure.example"
    _edit(content_file, {"projects": seed["projects"]})
    monkeypatch.setattr(tasks, "load_settings", lambda: settings)
    monkeypatch.setattr("sys.argv", ["tasks", "import-content", str(content_file)])

    assert tasks.main() == 1

    assert "projects.0.repository_url" in capsys.readouterr().err
    assert _rows(settings, "SELECT count(*) FROM projects") == [(0,)]


def test_names_differing_only_in_case_are_refused_by_the_database(settings: Settings) -> None:
    with pytest.raises(psycopg.errors.UniqueViolation):
        _rows(settings, "INSERT INTO skills (slug, name) VALUES ('a', 'Go'), ('b', 'GO')")


def test_a_resume_that_is_not_a_pdf_changes_nothing(settings: Settings, content_file: Path) -> None:
    fake = content_file.parent / "resume.pdf"
    fake.write_bytes(b"<html>not a pdf</html>")
    seed = json.loads(content_file.read_text())
    _edit(content_file, {"profile": seed["profile"] | {"resume": {"file": "resume.pdf"}}})

    with pytest.raises(InvalidDocumentError):
        import_content_file(content_file, settings)

    assert _rows(settings, "SELECT count(*) FROM site_profile") == [(0,)]
    assert _rows(settings, "SELECT count(*) FROM media_assets") == [(0,)]


def test_the_database_refuses_a_document_with_a_size_in_pixels(settings: Settings) -> None:
    with pytest.raises(psycopg.errors.CheckViolation):
        _rows(
            settings,
            "INSERT INTO media_assets (object_name, alt_text, content_type, byte_size, width,"
            " height, file_name) VALUES ('documents/x.pdf', '', 'application/pdf', 1, 1, 1,"
            " 'x.pdf') RETURNING id",
        )
