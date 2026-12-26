"""Response bodies for visitors. Drafts, status and administrative fields never appear."""

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from portfolio_api.shared.fields import EmploymentType

if TYPE_CHECKING:
    from portfolio_api.modules.portfolio.application import reading


class _Response(BaseModel):
    model_config = ConfigDict(frozen=True)


class Image(_Response):
    id: UUID
    alt_text: str
    width: int
    height: int

    @computed_field  # type: ignore[prop-decorator]  # Pydantic's documented pattern
    @property
    def url(self) -> str:
        """The address on the website, which serves the image through this API."""
        return f"/media/{self.id}"

    @classmethod
    def of(cls, image: reading.Image | None) -> Image | None:
        if image is None:
            return None
        return cls(id=image.id, alt_text=image.alt_text, width=image.width, height=image.height)


class Document(_Response):
    id: UUID

    @computed_field  # type: ignore[prop-decorator]  # Pydantic's documented pattern
    @property
    def url(self) -> str:
        """The address on the website, which serves the file through this API."""
        return f"/media/{self.id}"


class SkillRef(_Response):
    slug: str
    name: str

    @classmethod
    def of(cls, skill: reading.SkillRef) -> SkillRef:
        return cls(slug=skill.slug, name=skill.name)


class ProfileLink(_Response):
    label: str
    url: str


class ResearchWork(_Response):
    title: str
    status: str


class Profile(_Response):
    display_name: str
    headline: str
    roles: list[str]
    home_intro_markdown: str | None
    about_markdown: str | None
    location: str | None
    public_email: str | None
    links: list[ProfileLink]
    research: list[ResearchWork]
    updated_at: datetime
    portrait: Image | None
    resume: Document | None

    @classmethod
    def of(cls, profile: reading.Profile) -> Profile:
        record = profile.record
        return cls(
            display_name=record.display_name,
            headline=record.headline,
            roles=list(record.roles),
            home_intro_markdown=record.home_intro_markdown,
            about_markdown=record.about_markdown,
            location=record.location,
            public_email=record.public_email,
            links=[ProfileLink(label=link.label, url=link.url) for link in record.links],
            research=[
                ResearchWork(title=work.title, status=work.status) for work in record.research
            ],
            updated_at=record.updated_at,
            portrait=Image.of(profile.portrait),
            resume=Document(id=record.resume_id) if record.resume_id else None,
        )


class ProjectSummary(_Response):
    slug: str
    title: str
    summary: str
    area: str | None
    role: str | None
    repository_url: str | None
    demo_url: str | None
    started_on: date | None
    ended_on: date | None
    is_featured: bool
    published_at: datetime
    cover: Image | None
    skills: list[SkillRef]

    @classmethod
    def of(cls, project: reading.Project) -> ProjectSummary:
        record = project.record
        return cls(
            slug=record.slug,
            title=record.title,
            summary=record.summary,
            area=record.area,
            role=record.role,
            repository_url=record.repository_url,
            demo_url=record.demo_url,
            started_on=record.started_on,
            ended_on=record.ended_on,
            is_featured=record.is_featured,
            published_at=record.published_at,
            cover=Image.of(project.cover),
            skills=[SkillRef.of(skill) for skill in record.skills],
        )


class ProjectDetail(ProjectSummary):
    body_markdown: str | None
    updated_at: datetime

    @classmethod
    def of(cls, project: reading.Project) -> ProjectDetail:
        # Iterating a model yields its fields, keeping nested models as they are.
        return cls(
            **dict(ProjectSummary.of(project)),
            body_markdown=project.record.body_markdown,
            updated_at=project.record.updated_at,
        )


class ProjectPage(_Response):
    items: list[ProjectSummary]
    page: int
    page_size: int
    total: int

    @classmethod
    def of(cls, page: reading.Page[reading.Project]) -> ProjectPage:
        return cls(
            items=[ProjectSummary.of(project) for project in page.items],
            page=page.page,
            page_size=page.page_size,
            total=page.total,
        )


class SkillGroup(_Response):
    category: str
    skills: list[SkillRef]


class SkillGroupList(_Response):
    items: list[SkillGroup]

    @classmethod
    def of(cls, groups: list[reading.SkillGroup]) -> SkillGroupList:
        return cls(
            items=[
                SkillGroup(category=g.category, skills=[SkillRef.of(s) for s in g.skills])
                for g in groups
            ]
        )


class ExperienceEvent(_Response):
    title: str
    format: str
    venue: str | None
    started_on: date | None
    ended_on: date | None
    description_markdown: str | None
    photos: list[Image]

    @classmethod
    def of(cls, event: reading.Event) -> ExperienceEvent:
        record = event.record
        return cls(
            title=record.title,
            format=record.format,
            venue=record.venue,
            started_on=record.started_on,
            ended_on=record.ended_on,
            description_markdown=record.description_markdown,
            photos=[
                Image(id=p.id, alt_text=p.alt_text, width=p.width, height=p.height)
                for p in event.photos
            ],
        )


class Experience(_Response):
    id: UUID
    organization: str
    organization_url: str | None
    role: str
    employment_type: EmploymentType
    location: str | None
    started_on: date
    ended_on: date | None
    description_markdown: str | None
    events: list[ExperienceEvent]

    @classmethod
    def of(cls, experience: reading.Experience) -> Experience:
        record = experience.record
        # The check constraint guarantees a known type, and validation refuses any other.
        return cls.model_validate(
            {
                "id": record.id,
                "organization": record.organization,
                "organization_url": record.organization_url,
                "role": record.role,
                "employment_type": record.employment_type,
                "location": record.location,
                "started_on": record.started_on,
                "ended_on": record.ended_on,
                "description_markdown": record.description_markdown,
                "events": [ExperienceEvent.of(event) for event in experience.events],
            }
        )


class ExperienceList(_Response):
    items: list[Experience]

    @classmethod
    def of(cls, experiences: list[reading.Experience]) -> ExperienceList:
        return cls(items=[Experience.of(experience) for experience in experiences])
