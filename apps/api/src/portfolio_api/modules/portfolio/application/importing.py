"""Loads the owner's content from a file until the dashboard exists.

The file is the whole truth: categories, skills, projects and experiences
missing from it are removed.
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import InvalidContentError

if TYPE_CHECKING:
    from datetime import date
    from uuid import UUID

    from portfolio_api.modules.portfolio.application.reading import Link, ResearchWork


@dataclass(frozen=True)
class ImageSource:
    data: bytes
    alt_text: str


@dataclass(frozen=True)
class DocumentSource:
    data: bytes
    file_name: str


@dataclass(frozen=True)
class ProfileContent:
    display_name: str
    headline: str
    roles: tuple[str, ...]
    home_intro_markdown: str | None
    about_markdown: str | None
    location: str | None
    public_email: str | None
    links: tuple[Link, ...]
    research: tuple[ResearchWork, ...]
    portrait: ImageSource | None
    resume: DocumentSource | None


@dataclass(frozen=True)
class CategoryContent:
    name: str
    sort_order: int


@dataclass(frozen=True)
class SkillContent:
    slug: str
    name: str
    category: str | None
    sort_order: int


@dataclass(frozen=True)
class ProjectContent:
    slug: str
    title: str
    summary: str
    body_markdown: str | None
    area: str | None
    role: str | None
    repository_url: str | None
    demo_url: str | None
    cover: ImageSource | None
    started_on: date | None
    ended_on: date | None
    is_featured: bool
    sort_order: int
    published: bool
    skills: tuple[str, ...]


@dataclass(frozen=True)
class EventContent:
    title: str
    format: str
    venue: str | None
    started_on: date | None
    ended_on: date | None
    description_markdown: str | None
    photos: tuple[ImageSource, ...]


@dataclass(frozen=True)
class ExperienceContent:
    organization: str
    organization_url: str | None
    role: str
    employment_type: str
    location: str | None
    started_on: date
    ended_on: date | None
    description_markdown: str | None
    events: tuple[EventContent, ...]


@dataclass(frozen=True)
class SiteContent:
    profile: ProfileContent | None
    categories: tuple[CategoryContent, ...]
    skills: tuple[SkillContent, ...]
    projects: tuple[ProjectContent, ...]
    experiences: tuple[ExperienceContent, ...]


@dataclass(frozen=True)
class ImportResult:
    categories: int
    skills: int
    projects: int
    published_projects: int
    experiences: int
    profile: bool


class ContentWriter(Protocol):
    def save_profile(
        self, profile: ProfileContent, portrait_id: UUID | None, resume_id: UUID | None
    ) -> None: ...

    def replace_categories(self, categories: tuple[CategoryContent, ...]) -> dict[str, UUID]:
        """Keep exactly these categories and return their IDs by lower-case name."""
        ...

    def replace_skills(
        self, skills: tuple[SkillContent, ...], categories: dict[str, UUID]
    ) -> dict[str, UUID]:
        """Keep exactly these skills and return their IDs by slug."""
        ...

    def replace_projects(
        self,
        projects: tuple[ProjectContent, ...],
        covers: dict[str, UUID],
        skills: dict[str, UUID],
    ) -> None:
        """Keep exactly these projects. Publication dates already set are kept."""
        ...

    def replace_experiences(
        self, experiences: tuple[ExperienceContent, ...], photos: dict[ImageSource, UUID]
    ) -> None:
        """Keep exactly these experiences, with their events and stored photos."""
        ...

    def remove_unlisted_skills_and_categories(
        self, skills: dict[str, UUID], categories: dict[str, UUID]
    ) -> None: ...


class ImageStorer(Protocol):
    def __call__(self, source: ImageSource) -> UUID: ...


class DocumentStorer(Protocol):
    def __call__(self, source: DocumentSource) -> UUID: ...


class UnitOfWork(Protocol):
    def commit(self) -> None: ...


def _check_references(content: SiteContent) -> None:
    categories = {category.name.lower() for category in content.categories}
    skills = {skill.slug for skill in content.skills}
    problems = [
        f"Skill {skill.slug} names an unknown category."
        for skill in content.skills
        if skill.category is not None and skill.category.lower() not in categories
    ] + [
        f"Project {project.slug} names an unknown skill: {slug}."
        for project in content.projects
        for slug in project.skills
        if slug not in skills
    ]
    if problems:
        raise InvalidContentError(" ".join(problems))


def import_content(
    content: SiteContent,
    writer: ContentWriter,
    store_image: ImageStorer,
    store_document: DocumentStorer,
    unit: UnitOfWork,
) -> ImportResult:
    """Apply the whole file in one transaction, or nothing."""
    _check_references(content)
    if content.profile is not None:
        portrait, resume = content.profile.portrait, content.profile.resume
        writer.save_profile(
            content.profile,
            store_image(portrait) if portrait else None,
            store_document(resume) if resume else None,
        )
    covers = {
        project.slug: store_image(project.cover) for project in content.projects if project.cover
    }
    photos = {
        photo: store_image(photo)
        for experience in content.experiences
        for event in experience.events
        for photo in event.photos
    }
    categories = writer.replace_categories(content.categories)
    skills = writer.replace_skills(content.skills, categories)
    # Projects first: a skill still used by a removed project cannot be deleted before it.
    writer.replace_projects(content.projects, covers, skills)
    writer.remove_unlisted_skills_and_categories(skills, categories)
    writer.replace_experiences(content.experiences, photos)
    unit.commit()
    return ImportResult(
        categories=len(content.categories),
        skills=len(content.skills),
        projects=len(content.projects),
        published_projects=sum(project.published for project in content.projects),
        experiences=len(content.experiences),
        profile=content.profile is not None,
    )
