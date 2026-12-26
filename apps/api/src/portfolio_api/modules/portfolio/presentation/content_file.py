"""The import file: the owner's content as JSON, with images beside it.

List order is display order. Image paths are relative to the file.
"""

from datetime import date
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from portfolio_api.modules.portfolio.application.importing import (
    CategoryContent,
    DocumentSource,
    EventContent,
    ExperienceContent,
    ImageSource,
    ProfileContent,
    ProjectContent,
    SiteContent,
    SkillContent,
)
from portfolio_api.modules.portfolio.application.reading import Link, ResearchWork
from portfolio_api.shared.fields import (
    Email,
    EmploymentType,
    OptionalLink,
    OptionalText,
    Slug,
    Text,
)
from portfolio_api.shared.fields import Link as LinkField


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class DocumentFile(_Strict):
    file: Path

    def load(self, base: Path) -> DocumentSource:
        return DocumentSource((base / self.file).read_bytes(), self.file.name)


class ImageFile(_Strict):
    file: Path
    # Empty for a decorative image.
    alt_text: str = Field(max_length=300)

    def load(self, base: Path) -> ImageSource:
        return ImageSource((base / self.file).read_bytes(), self.alt_text.strip())


class LinkEntry(_Strict):
    label: Text = Field(max_length=60)
    url: LinkField


class ResearchEntry(_Strict):
    title: Text = Field(max_length=200)
    # Such as "Ongoing".
    status: Text = Field(max_length=40)


class ProfileEntry(_Strict):
    display_name: Text = Field(max_length=100)
    headline: Text = Field(max_length=200)
    roles: list[Text] = Field(default_factory=list, max_length=5)
    home_intro_markdown: OptionalText = Field(default=None, max_length=10_000)
    about_markdown: OptionalText = Field(default=None, max_length=20_000)
    location: OptionalText = Field(default=None, max_length=120)
    public_email: Email | None = None
    links: list[LinkEntry] = Field(default_factory=list, max_length=12)
    research: list[ResearchEntry] = Field(default_factory=list, max_length=10)
    portrait: ImageFile | None = None
    # A PDF. Its own file name is what visitors' browsers offer when they save it.
    resume: DocumentFile | None = None

    @field_validator("roles")
    @classmethod
    def _roles_are_short(cls, roles: list[str]) -> list[str]:
        if any(len(role) > 40 for role in roles):
            raise ValueError("Each role must be at most 40 characters.")
        return roles


class CategoryEntry(_Strict):
    name: Text = Field(max_length=80)


class SkillEntry(_Strict):
    slug: Slug = Field(max_length=80)
    name: Text = Field(max_length=80)
    category: str | None = None


class ProjectEntry(_Strict):
    slug: Slug = Field(max_length=120)
    title: Text = Field(max_length=160)
    summary: Text = Field(max_length=400)
    body_markdown: OptionalText = Field(default=None, max_length=100_000)
    # The field of work the projects page groups by, such as "Computer Vision".
    area: OptionalText = Field(default=None, max_length=60)
    role: OptionalText = Field(default=None, max_length=120)
    repository_url: OptionalLink = Field(default=None, max_length=2048)
    demo_url: OptionalLink = Field(default=None, max_length=2048)
    cover: ImageFile | None = None
    started_on: date | None = None
    ended_on: date | None = None
    is_featured: bool = False
    published: bool = False
    skills: list[str] = Field(default_factory=list, max_length=30)

    @model_validator(mode="after")
    def _dates_in_order(self) -> Self:
        if self.ended_on and (self.started_on is None or self.ended_on < self.started_on):
            raise ValueError("ended_on needs started_on and must not be before it.")
        if len(set(self.skills)) != len(self.skills):
            raise ValueError("A skill is listed twice.")
        return self


class EventEntry(_Strict):
    title: Text = Field(max_length=160)
    # What it was, such as "Workshop".
    format: Text = Field(max_length=60)
    venue: OptionalText = Field(default=None, max_length=120)
    started_on: date | None = None
    # Only for an event that ran for more than a day.
    ended_on: date | None = None
    description_markdown: OptionalText = Field(default=None, max_length=5_000)
    photos: list[ImageFile] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def _dates_in_order(self) -> Self:
        if self.ended_on and (self.started_on is None or self.ended_on < self.started_on):
            raise ValueError("ended_on needs started_on and must not be before it.")
        if len({photo.file for photo in self.photos}) != len(self.photos):
            raise ValueError("A photo is listed twice.")
        return self


class ExperienceEntry(_Strict):
    organization: Text = Field(max_length=160)
    organization_url: OptionalLink = Field(default=None, max_length=2048)
    role: Text = Field(max_length=160)
    employment_type: EmploymentType
    location: OptionalText = Field(default=None, max_length=120)
    started_on: date
    # Left out while the role is current.
    ended_on: date | None = None
    description_markdown: OptionalText = Field(default=None, max_length=5_000)
    events: list[EventEntry] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def _dates_in_order(self) -> Self:
        if self.ended_on and self.ended_on < self.started_on:
            raise ValueError("ended_on must not be before started_on.")
        return self


def _unique(values: list[str], what: str) -> None:
    if len(set(values)) != len(values):
        raise ValueError(f"Two {what} are the same.")


class ContentFile(_Strict):
    profile: ProfileEntry | None = None
    skill_categories: list[CategoryEntry] = Field(default_factory=list)
    skills: list[SkillEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    experiences: list[ExperienceEntry] = Field(default_factory=list)

    @model_validator(mode="after")
    def _names_are_unique(self) -> Self:
        _unique([c.name.lower() for c in self.skill_categories], "category names")
        _unique([s.slug for s in self.skills], "skill slugs")
        _unique([s.name.lower() for s in self.skills], "skill names")
        _unique([p.slug for p in self.projects], "project slugs")
        return self

    def to_content(self, base: Path) -> SiteContent:
        """Convert to the use case's input, reading every image from beside the file."""
        profile = self.profile
        return SiteContent(
            profile=None
            if profile is None
            else ProfileContent(
                display_name=profile.display_name,
                headline=profile.headline,
                roles=tuple(profile.roles),
                home_intro_markdown=profile.home_intro_markdown,
                about_markdown=profile.about_markdown,
                location=profile.location,
                public_email=profile.public_email,
                links=tuple(Link(link.label, link.url) for link in profile.links),
                research=tuple(ResearchWork(r.title, r.status) for r in profile.research),
                portrait=profile.portrait.load(base) if profile.portrait else None,
                resume=profile.resume.load(base) if profile.resume else None,
            ),
            categories=tuple(
                CategoryContent(c.name, order) for order, c in enumerate(self.skill_categories)
            ),
            skills=tuple(
                SkillContent(s.slug, s.name, s.category, order)
                for order, s in enumerate(self.skills)
            ),
            projects=tuple(
                ProjectContent(
                    slug=p.slug,
                    title=p.title,
                    summary=p.summary,
                    body_markdown=p.body_markdown,
                    area=p.area,
                    role=p.role,
                    repository_url=p.repository_url,
                    demo_url=p.demo_url,
                    cover=p.cover.load(base) if p.cover else None,
                    started_on=p.started_on,
                    ended_on=p.ended_on,
                    is_featured=p.is_featured,
                    sort_order=order,
                    published=p.published,
                    skills=tuple(p.skills),
                )
                for order, p in enumerate(self.projects)
            ),
            experiences=tuple(
                ExperienceContent(
                    organization=e.organization,
                    organization_url=e.organization_url,
                    role=e.role,
                    employment_type=e.employment_type,
                    location=e.location,
                    started_on=e.started_on,
                    ended_on=e.ended_on,
                    description_markdown=e.description_markdown,
                    events=tuple(
                        EventContent(
                            title=event.title,
                            format=event.format,
                            venue=event.venue,
                            started_on=event.started_on,
                            ended_on=event.ended_on,
                            description_markdown=event.description_markdown,
                            photos=tuple(photo.load(base) for photo in event.photos),
                        )
                        for event in e.events
                    ),
                )
                for e in self.experiences
            ),
        )
