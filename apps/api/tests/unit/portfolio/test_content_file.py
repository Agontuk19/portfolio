import pytest
from pydantic import ValidationError

from portfolio_api.modules.portfolio.presentation.content_file import ContentFile

PROJECT = {"slug": "demo", "title": "Demo", "summary": "A demo."}


def _check(content: dict[str, object]) -> None:
    ContentFile.model_validate(content)


@pytest.mark.parametrize(
    "dates",
    [{"ended_on": "2026-01-01"}, {"started_on": "2026-02-01", "ended_on": "2026-01-01"}],
)
def test_an_end_date_needs_an_earlier_start(dates: dict[str, str]) -> None:
    with pytest.raises(ValidationError, match="ended_on"):
        _check({"projects": [PROJECT | dates]})


def test_a_skill_listed_twice_on_a_project_is_refused() -> None:
    with pytest.raises(ValidationError, match="listed twice"):
        _check({"projects": [PROJECT | {"skills": ["python", "python"]}]})


def test_two_projects_with_one_slug_are_refused() -> None:
    with pytest.raises(ValidationError, match="project slugs"):
        _check({"projects": [PROJECT, PROJECT]})


def test_category_names_are_compared_without_case() -> None:
    with pytest.raises(ValidationError, match="category names"):
        _check({"skill_categories": [{"name": "Tools"}, {"name": "tools"}]})


def test_unknown_fields_are_refused() -> None:
    with pytest.raises(ValidationError, match="Extra inputs"):
        _check({"projects": [PROJECT | {"status": "published"}]})


PROFILE = {"display_name": "Name", "headline": "Headline"}


@pytest.mark.parametrize(
    ("roles", "error"),
    [(["One"] * 6, "at most 5"), (["x" * 41], "at most 40"), (["  "], "at least 1")],
)
def test_roles_are_short_and_few(roles: list[str], error: str) -> None:
    with pytest.raises(ValidationError, match=error):
        _check({"profile": PROFILE | {"roles": roles}})


def test_a_resume_is_a_file_beside_the_content_file() -> None:
    with pytest.raises(ValidationError, match="resume"):
        _check({"profile": PROFILE | {"resume": "https://example.com/cv.pdf"}})


EXPERIENCE = {
    "organization": "Example Society",
    "role": "Organizer",
    "employment_type": "volunteer",
    "started_on": "2026-01-01",
}


@pytest.mark.parametrize(
    ("change", "error"),
    [
        ({"ended_on": "2025-12-31"}, "before the start date"),
        ({"employment_type": "hobby"}, "employment_type"),
        ({"organization_url": "http://example.com"}, "https"),
    ],
)
def test_an_experience_is_checked(change: dict[str, str], error: str) -> None:
    _check({"experiences": [EXPERIENCE]})
    with pytest.raises(ValidationError, match=error):
        _check({"experiences": [EXPERIENCE | change]})


@pytest.mark.parametrize(
    ("change", "error"),
    [
        ({"ended_on": "2026-05-02"}, "needs a start date"),
        ({"started_on": "2026-05-02", "ended_on": "2026-05-01"}, "before it"),
        ({"format": " "}, "format"),
        ({"photos": [{"file": "a.png", "alt_text": ""}] * 2}, "listed twice"),
    ],
)
def test_an_event_is_checked(change: dict[str, object], error: str) -> None:
    event: dict[str, object] = {"title": "Example Talk", "format": "Seminar"}
    _check({"experiences": [EXPERIENCE | {"events": [event]}]})
    with pytest.raises(ValidationError, match=error):
        _check({"experiences": [EXPERIENCE | {"events": [event | change]}]})
