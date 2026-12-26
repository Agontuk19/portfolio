"""Use cases for the owner: writing, publishing and deleting projects."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal, Protocol

from portfolio_api.shared.errors import ConflictError, InvalidFieldError, NotFoundError

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import date, datetime
    from uuid import UUID

    from portfolio_api.modules.portfolio.application.reading import Image, ImageCatalog

type Status = Literal["draft", "published"]


class SlugTakenError(ConflictError):
    code = "slug_taken"

    def __init__(self) -> None:
        super().__init__("Another project already uses this address.")


class SlugLockedError(ConflictError):
    code = "slug_locked"

    def __init__(self) -> None:
        super().__init__("The address cannot change once the project has been published.")


# The home page shows this many projects, side by side.
FEATURED_PLACES = 3


class HomePageFullError(ConflictError):
    code = "home_page_full"

    def __init__(self) -> None:
        super().__init__(f"The home page already has its {FEATURED_PLACES} projects.")


@dataclass(frozen=True)
class ProjectDraft:
    """Everything the owner can edit."""

    slug: str
    title: str
    summary: str
    body_markdown: str | None
    area: str | None
    role: str | None
    repository_url: str | None
    demo_url: str | None
    cover_media_id: UUID | None
    started_on: date | None
    ended_on: date | None
    is_featured: bool
    sort_order: int
    skill_ids: tuple[UUID, ...]


@dataclass(frozen=True)
class ManagedProject:
    id: UUID
    content: ProjectDraft
    status: Status
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True)
class CoveredProject:
    project: ManagedProject
    cover: Image | None


@dataclass(frozen=True)
class SkillOption:
    id: UUID
    slug: str
    name: str
    category: str | None


class ProjectStore(Protocol):
    def list_all(self) -> list[ManagedProject]:
        """Every project, in the order visitors see them."""
        ...

    def find(self, project_id: UUID) -> ManagedProject | None: ...

    def add(self, content: ProjectDraft, now: datetime) -> UUID:
        """Create a draft. Raise SlugTakenError if the address is in use."""
        ...

    def save(self, project_id: UUID, content: ProjectDraft, now: datetime) -> None:
        """Replace the content. Raise SlugTakenError if the address is in use."""
        ...

    def set_status(self, project_id: UUID, status: Status, now: datetime) -> None:
        """Change what visitors see. The first publication sets `published_at` for good."""
        ...

    def delete(self, project_id: UUID) -> None: ...

    def skills(self) -> list[SkillOption]: ...


class AuditLog(Protocol):
    def record(
        self, event_type: str, now: datetime, subject: bytes | None = None, **details: str | bool
    ) -> None: ...


class Transaction(Protocol):
    def commit(self) -> None: ...


@dataclass(frozen=True)
class ManageProjects:
    store: ProjectStore
    images: ImageCatalog
    audit: AuditLog
    transaction: Transaction

    def list_all(self) -> list[CoveredProject]:
        return self._with_covers(self.store.list_all())

    def get(self, project_id: UUID) -> CoveredProject:
        return self._with_covers([self._require(project_id)])[0]

    def create(self, content: ProjectDraft, now: datetime) -> CoveredProject:
        self._check_references(content)
        if content.is_featured:
            self._require_free_place()
        project_id = self.store.add(content, now)
        self.transaction.commit()
        return self.get(project_id)

    def save(self, project_id: UUID, content: ProjectDraft, now: datetime) -> CoveredProject:
        current = self._require(project_id)
        # Public addresses stay stable, since nothing redirects from an old one.
        if current.published_at is not None and content.slug != current.content.slug:
            raise SlugLockedError
        self._check_references(content)
        if content.is_featured and not current.content.is_featured:
            self._require_free_place()
        self.store.save(project_id, content, now)
        self.transaction.commit()
        return self.get(project_id)

    def set_status(self, project_id: UUID, status: Status, now: datetime) -> CoveredProject:
        """Publish or unpublish. Repeating it changes nothing."""
        if self._require(project_id).status != status:
            self.store.set_status(project_id, status, now)
            self.transaction.commit()
            event = "content_published" if status == "published" else "content_unpublished"
            self._record(event, project_id, now)
        return self.get(project_id)

    def delete(self, project_id: UUID, now: datetime) -> None:
        self._require(project_id)
        self.store.delete(project_id)
        self.transaction.commit()
        self._record("content_deleted", project_id, now)

    def _record(self, event: str, project_id: UUID, now: datetime) -> None:
        self.audit.record(event, now, type="project", id=str(project_id))

    def _require(self, project_id: UUID) -> ManagedProject:
        project = self.store.find(project_id)
        if project is None:
            raise NotFoundError("There is no such project.")
        return project

    def _require_free_place(self) -> None:
        # Drafts count too. Otherwise publishing one could push another project off the page.
        featured = [p for p in self.store.list_all() if p.content.is_featured]
        if len(featured) >= FEATURED_PLACES:
            raise HomePageFullError

    def _check_references(self, content: ProjectDraft) -> None:
        cover = content.cover_media_id
        if cover is not None and cover not in self.images([cover]):
            raise InvalidFieldError("cover_media_id", "There is no such image.")
        if not set(content.skill_ids) <= {skill.id for skill in self.store.skills()}:
            raise InvalidFieldError("skill_ids", "There is no such skill.")

    def _with_covers(self, projects: Iterable[ManagedProject]) -> list[CoveredProject]:
        projects = tuple(projects)
        covers = self.images(
            p.content.cover_media_id for p in projects if p.content.cover_media_id is not None
        )
        return [
            CoveredProject(
                project,
                covers.get(project.content.cover_media_id)
                if project.content.cover_media_id
                else None,
            )
            for project in projects
        ]
