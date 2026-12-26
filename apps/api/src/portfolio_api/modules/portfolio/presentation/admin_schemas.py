"""Bodies for the owner's dashboard. Unlike the public ones, they include drafts and status."""

from datetime import date, datetime
from typing import TYPE_CHECKING, Annotated, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from portfolio_api.modules.portfolio.application.managing import ProjectDraft, Status
from portfolio_api.modules.portfolio.presentation.schemas import Image
from portfolio_api.shared.fields import Blankable, OptionalLink, Slug, Text

if TYPE_CHECKING:
    from portfolio_api.modules.portfolio.application.managing import CoveredProject, SkillOption


class ProjectInput(BaseModel):
    """Every editable field. Status changes only through publish and unpublish."""

    model_config = ConfigDict(extra="forbid")

    slug: Slug = Field(max_length=120)
    title: Text = Field(max_length=160)
    summary: Text = Field(max_length=400)
    body_markdown: Blankable[Annotated[str, Field(max_length=100_000)]] = None
    area: Blankable[Annotated[str, Field(max_length=60)]] = None
    role: Blankable[Annotated[str, Field(max_length=120)]] = None
    repository_url: OptionalLink = None
    demo_url: OptionalLink = None
    cover_media_id: UUID | None = None
    started_on: date | None = None
    ended_on: date | None = None
    is_featured: bool = False
    sort_order: int = Field(default=0, ge=0, le=10_000)
    skill_ids: list[UUID] = Field(default_factory=list, max_length=30)

    @model_validator(mode="after")
    def _is_consistent(self) -> Self:
        if self.ended_on and (self.started_on is None or self.ended_on < self.started_on):
            raise ValueError("The end date needs a start date and must not be before it.")
        if len(set(self.skill_ids)) != len(self.skill_ids):
            raise ValueError("A skill is listed twice.")
        return self

    def to_draft(self) -> ProjectDraft:
        return ProjectDraft(
            slug=self.slug,
            title=self.title,
            summary=self.summary,
            body_markdown=self.body_markdown,
            area=self.area,
            role=self.role,
            repository_url=self.repository_url,
            demo_url=self.demo_url,
            cover_media_id=self.cover_media_id,
            started_on=self.started_on,
            ended_on=self.ended_on,
            is_featured=self.is_featured,
            sort_order=self.sort_order,
            skill_ids=tuple(self.skill_ids),
        )


class AdminProject(BaseModel):
    id: UUID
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
    skill_ids: list[UUID]
    status: Status
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime
    cover: Image | None

    @classmethod
    def of(cls, covered: CoveredProject) -> AdminProject:
        project, content = covered.project, covered.project.content
        return cls(
            id=project.id,
            slug=content.slug,
            title=content.title,
            summary=content.summary,
            body_markdown=content.body_markdown,
            area=content.area,
            role=content.role,
            repository_url=content.repository_url,
            demo_url=content.demo_url,
            cover_media_id=content.cover_media_id,
            started_on=content.started_on,
            ended_on=content.ended_on,
            is_featured=content.is_featured,
            sort_order=content.sort_order,
            skill_ids=list(content.skill_ids),
            status=project.status,
            published_at=project.published_at,
            created_at=project.created_at,
            updated_at=project.updated_at,
            cover=Image.of(covered.cover),
        )


class AdminProjectListItem(BaseModel):
    id: UUID
    slug: str
    title: str
    area: str | None
    status: Status
    published_at: datetime | None
    updated_at: datetime
    is_featured: bool
    sort_order: int
    cover: Image | None

    @classmethod
    def of(cls, covered: CoveredProject) -> AdminProjectListItem:
        project, content = covered.project, covered.project.content
        return cls(
            id=project.id,
            slug=content.slug,
            title=content.title,
            area=content.area,
            status=project.status,
            published_at=project.published_at,
            updated_at=project.updated_at,
            is_featured=content.is_featured,
            sort_order=content.sort_order,
            cover=Image.of(covered.cover),
        )


class AdminProjectList(BaseModel):
    items: list[AdminProjectListItem]


class SkillChoice(BaseModel):
    id: UUID
    slug: str
    name: str
    category: str | None

    @classmethod
    def of(cls, skill: SkillOption) -> SkillChoice:
        return cls(id=skill.id, slug=skill.slug, name=skill.name, category=skill.category)


class SkillChoiceList(BaseModel):
    items: list[SkillChoice]
