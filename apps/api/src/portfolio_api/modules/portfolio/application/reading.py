"""Use cases that read published content for visitors."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import NotFoundError

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import date, datetime
    from uuid import UUID


@dataclass(frozen=True)
class Image:
    id: UUID
    alt_text: str
    width: int
    height: int


@dataclass(frozen=True)
class SkillRef:
    slug: str
    name: str


@dataclass(frozen=True)
class SkillGroup:
    category: str
    skills: tuple[SkillRef, ...]


@dataclass(frozen=True)
class Link:
    label: str
    url: str


@dataclass(frozen=True)
class ResearchWork:
    title: str
    status: str


@dataclass(frozen=True)
class EventRecord:
    title: str
    format: str
    venue: str | None
    started_on: date | None
    ended_on: date | None
    description_markdown: str | None
    photo_ids: tuple[UUID, ...]


@dataclass(frozen=True)
class ExperienceRecord:
    id: UUID
    organization: str
    organization_url: str | None
    role: str
    employment_type: str
    location: str | None
    started_on: date
    ended_on: date | None
    description_markdown: str | None
    events: tuple[EventRecord, ...]


@dataclass(frozen=True)
class ProfileRecord:
    display_name: str
    headline: str
    roles: tuple[str, ...]
    home_intro_markdown: str | None
    about_markdown: str | None
    location: str | None
    public_email: str | None
    links: tuple[Link, ...]
    research: tuple[ResearchWork, ...]
    updated_at: datetime
    portrait_id: UUID | None
    resume_id: UUID | None


@dataclass(frozen=True)
class ProjectRecord:
    slug: str
    title: str
    summary: str
    body_markdown: str | None
    area: str | None
    role: str | None
    repository_url: str | None
    demo_url: str | None
    started_on: date | None
    ended_on: date | None
    is_featured: bool
    published_at: datetime
    updated_at: datetime
    skills: tuple[SkillRef, ...]
    cover_id: UUID | None


@dataclass(frozen=True)
class Profile:
    record: ProfileRecord
    portrait: Image | None


@dataclass(frozen=True)
class Project:
    record: ProjectRecord
    cover: Image | None


@dataclass(frozen=True)
class Event:
    record: EventRecord
    photos: tuple[Image, ...]


@dataclass(frozen=True)
class Experience:
    record: ExperienceRecord
    events: tuple[Event, ...]


@dataclass(frozen=True)
class ProjectFilter:
    skill: str | None
    featured: bool | None


@dataclass(frozen=True)
class Page[T]:
    items: tuple[T, ...]
    page: int
    page_size: int
    total: int


class PublishedContent(Protocol):
    """Reads only what visitors may see: never drafts."""

    def profile(self) -> ProfileRecord | None: ...
    def projects(
        self, where: ProjectFilter, offset: int, limit: int
    ) -> tuple[list[ProjectRecord], int]: ...
    def project(self, slug: str) -> ProjectRecord | None: ...
    def skill_groups(self) -> list[SkillGroup]: ...
    def experiences(self) -> list[ExperienceRecord]: ...


class ImageCatalog(Protocol):
    def __call__(self, ids: Iterable[UUID]) -> dict[UUID, Image]: ...


def get_profile(content: PublishedContent, images: ImageCatalog) -> Profile:
    record = content.profile()
    if record is None:
        raise NotFoundError("The profile has not been saved yet.")
    found = images([record.portrait_id] if record.portrait_id else [])
    return Profile(record, found.get(record.portrait_id) if record.portrait_id else None)


def _with_covers(records: list[ProjectRecord], images: ImageCatalog) -> tuple[Project, ...]:
    covers = images(record.cover_id for record in records if record.cover_id)
    return tuple(
        Project(record, covers.get(record.cover_id) if record.cover_id else None)
        for record in records
    )


def list_projects(
    content: PublishedContent,
    images: ImageCatalog,
    where: ProjectFilter,
    page: int,
    page_size: int,
) -> Page[Project]:
    records, total = content.projects(where, (page - 1) * page_size, page_size)
    return Page(_with_covers(records, images), page, page_size, total)


def get_project(content: PublishedContent, images: ImageCatalog, slug: str) -> Project:
    record = content.project(slug)
    if record is None:
        raise NotFoundError("No such project.")
    return _with_covers([record], images)[0]


def list_skill_groups(content: PublishedContent) -> list[SkillGroup]:
    return content.skill_groups()


def list_experiences(content: PublishedContent, images: ImageCatalog) -> list[Experience]:
    records = content.experiences()
    found = images(i for record in records for event in record.events for i in event.photo_ids)
    return [
        Experience(
            record,
            tuple(
                Event(event, tuple(found[i] for i in event.photo_ids if i in found))
                for event in record.events
            ),
        )
        for record in records
    ]
