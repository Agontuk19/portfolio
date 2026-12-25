from datetime import UTC, datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

import pytest

from portfolio_api.modules.portfolio.application.reading import (
    ExperienceRecord,
    Image,
    ProfileRecord,
    ProjectFilter,
    ProjectRecord,
    SkillGroup,
    get_profile,
    get_project,
    list_projects,
)
from portfolio_api.shared.errors import NotFoundError

if TYPE_CHECKING:
    from collections.abc import Iterable

NOW = datetime(2026, 12, 1, tzinfo=UTC)
COVER = uuid4()


def _project(slug: str, cover_id: UUID | None = None) -> ProjectRecord:
    return ProjectRecord(
        slug=slug,
        title="Title",
        summary="Summary",
        body_markdown=None,
        area=None,
        role=None,
        repository_url=None,
        demo_url=None,
        started_on=None,
        ended_on=None,
        is_featured=False,
        published_at=NOW,
        updated_at=NOW,
        skills=(),
        cover_id=cover_id,
    )


class FakeContent:
    def __init__(self, profile: ProfileRecord | None = None) -> None:
        self._profile = profile
        self._projects = [_project("one", COVER), _project("two")]
        self.asked: tuple[int, int] | None = None

    def profile(self) -> ProfileRecord | None:
        return self._profile

    def projects(
        self, where: ProjectFilter, offset: int, limit: int
    ) -> tuple[list[ProjectRecord], int]:
        self.asked = (offset, limit)
        return self._projects[offset : offset + limit], len(self._projects)

    def project(self, slug: str) -> ProjectRecord | None:
        return next((p for p in self._projects if p.slug == slug), None)

    def skill_groups(self) -> list[SkillGroup]:
        return []

    def experiences(self) -> list[ExperienceRecord]:
        return []


def images(ids: Iterable[UUID]) -> dict[UUID, Image]:
    return {i: Image(i, "Cover", 10, 5) for i in ids if i == COVER}


def test_profile_is_not_found_until_it_is_saved() -> None:
    with pytest.raises(NotFoundError):
        get_profile(FakeContent(), images)


def test_pages_translate_to_offsets() -> None:
    content = FakeContent()

    page = list_projects(content, images, ProjectFilter(None, None), page=2, page_size=1)

    assert content.asked == (1, 1)
    assert [p.record.slug for p in page.items] == ["two"]
    assert page.total == 2


def test_covers_are_attached_to_their_projects() -> None:
    project = get_project(FakeContent(), images, "one")

    assert project.cover == Image(COVER, "Cover", 10, 5)


def test_unknown_project_is_not_found() -> None:
    with pytest.raises(NotFoundError):
        get_project(FakeContent(), images, "missing")
