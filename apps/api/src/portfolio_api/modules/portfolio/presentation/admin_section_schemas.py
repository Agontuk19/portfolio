"""Bodies for the dashboard's About, Research, Experience and Skills pages."""

from typing import TYPE_CHECKING, Annotated, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from portfolio_api.modules.portfolio.application import reading
from portfolio_api.modules.portfolio.application.managing_experiences import ExperienceDraft
from portfolio_api.modules.portfolio.application.managing_skills import (
    BoardDraft,
    SkillDraft,
    SkillGroupDraft,
)
from portfolio_api.modules.portfolio.presentation.experience_fields import (
    EventFields,
    ExperienceFields,
)
from portfolio_api.shared.fields import Blankable, Text

if TYPE_CHECKING:
    from portfolio_api.modules.portfolio.application.managing_skills import (
        ManagedSkill,
        SkillBoard,
    )


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AboutText(_Input):
    about_markdown: Blankable[Annotated[str, Field(max_length=20_000)]] = None


class ResearchItem(_Input):
    title: Text = Field(max_length=200)
    # Such as "Ongoing".
    status: Text = Field(max_length=40)


class ResearchList(_Input):
    items: list[ResearchItem] = Field(max_length=10)

    def to_works(self) -> tuple[reading.ResearchWork, ...]:
        return tuple(reading.ResearchWork(item.title, item.status) for item in self.items)

    @classmethod
    def of(cls, works: tuple[reading.ResearchWork, ...]) -> ResearchList:
        return cls(items=[ResearchItem(title=w.title, status=w.status) for w in works])


class EventInput(EventFields):
    photo_ids: list[UUID] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def _photos_differ(self) -> Self:
        if len(set(self.photo_ids)) != len(self.photo_ids):
            raise ValueError("A photo is listed twice.")
        return self


class ExperienceInput(ExperienceFields):
    events: list[EventInput] = Field(default_factory=list, max_length=20)

    def to_draft(self) -> ExperienceDraft:
        return ExperienceDraft(
            organization=self.organization,
            organization_url=self.organization_url,
            role=self.role,
            employment_type=self.employment_type,
            location=self.location,
            started_on=self.started_on,
            ended_on=self.ended_on,
            description_markdown=self.description_markdown,
            events=tuple(
                reading.EventRecord(
                    title=event.title,
                    format=event.format,
                    venue=event.venue,
                    started_on=event.started_on,
                    ended_on=event.ended_on,
                    description_markdown=event.description_markdown,
                    photo_ids=tuple(event.photo_ids),
                )
                for event in self.events
            ),
        )


class SkillInput(_Input):
    # Left out for a new skill.
    id: UUID | None = None
    name: Text = Field(max_length=80)

    def to_draft(self) -> SkillDraft:
        return SkillDraft(self.id, self.name)


class SkillGroupInput(_Input):
    # Left out for a new group.
    id: UUID | None = None
    name: Text = Field(max_length=80)
    skills: list[SkillInput] = Field(max_length=60)


def _repeated(names: list[str]) -> str | None:
    seen: set[str] = set()
    for name in names:
        if name.lower() in seen:
            return name
        seen.add(name.lower())
    return None


class SkillBoardInput(_Input):
    """Every group and skill in display order. A skill that is left out is removed."""

    groups: list[SkillGroupInput] = Field(max_length=20)
    # Skills that projects can name but the skills section leaves out.
    unlisted: list[SkillInput] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def _everything_differs(self) -> Self:
        skills = [skill for group in self.groups for skill in group.skills] + self.unlisted
        for what, names in (
            ("groups", [group.name for group in self.groups]),
            ("skills", [skill.name for skill in skills]),
        ):
            if name := _repeated(names):
                raise ValueError(f"Two {what} are called {name}.")
        for ids in ([g.id for g in self.groups if g.id], [s.id for s in skills if s.id]):
            if len(set(ids)) != len(ids):
                raise ValueError("An entry is listed twice.")
        return self

    def to_draft(self) -> BoardDraft:
        return BoardDraft(
            groups=tuple(
                SkillGroupDraft(g.id, g.name, tuple(s.to_draft() for s in g.skills))
                for g in self.groups
            ),
            unlisted=tuple(skill.to_draft() for skill in self.unlisted),
        )


class BoardSkill(BaseModel):
    id: UUID
    slug: str
    name: str
    # How many projects name it, drafts included. Such a skill cannot be removed.
    projects: int

    @classmethod
    def of(cls, skill: ManagedSkill) -> BoardSkill:
        return cls(id=skill.id, slug=skill.slug, name=skill.name, projects=skill.projects)


class BoardGroup(BaseModel):
    id: UUID
    name: str
    skills: list[BoardSkill]


class AdminSkillBoard(BaseModel):
    groups: list[BoardGroup]
    unlisted: list[BoardSkill]

    @classmethod
    def of(cls, board: SkillBoard) -> AdminSkillBoard:
        return cls(
            groups=[
                BoardGroup(id=g.id, name=g.name, skills=[BoardSkill.of(s) for s in g.skills])
                for g in board.groups
            ],
            unlisted=[BoardSkill.of(skill) for skill in board.unlisted],
        )
