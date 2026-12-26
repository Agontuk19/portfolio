"""Writes the about text, research, experiences and skills. The use cases decide when to commit."""

from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import delete, func, select

from portfolio_api.modules.portfolio.application.managing_skills import (
    ManagedSkill,
    ManagedSkillGroup,
    SkillBoard,
)
from portfolio_api.modules.portfolio.infrastructure.models import (
    ExperienceEventModel,
    ExperienceEventPhotoModel,
    ExperienceModel,
    ProjectSkillModel,
    SiteProfileModel,
    SkillCategoryModel,
    SkillModel,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime
    from uuid import UUID

    from sqlalchemy.orm import Session

    from portfolio_api.modules.portfolio.application.managing_experiences import ExperienceDraft
    from portfolio_api.modules.portfolio.application.managing_skills import BoardDraft, SkillDraft
    from portfolio_api.modules.portfolio.application.reading import EventRecord, ResearchWork


class SqlProfileStore:
    def __init__(self, session: Session) -> None:
        self._session = session

    def save_about(self, markdown: str | None, now: datetime) -> None:
        row = self._session.scalars(select(SiteProfileModel)).one()
        row.about_markdown = markdown
        row.updated_at = now
        self._session.flush()

    def save_research(self, works: tuple[ResearchWork, ...], now: datetime) -> None:
        row = self._session.scalars(select(SiteProfileModel)).one()
        row.research = [{"title": work.title, "status": work.status} for work in works]
        row.updated_at = now
        self._session.flush()


class SqlExperienceStore:
    def __init__(self, session: Session) -> None:
        self._session = session

    def exists(self, experience_id: UUID) -> bool:
        return self._session.get(ExperienceModel, experience_id) is not None

    def add(self, content: ExperienceDraft, now: datetime) -> UUID:
        row = ExperienceModel(created_at=now)
        self._write(row, content, now)
        return row.id

    def save(self, experience_id: UUID, content: ExperienceDraft, now: datetime) -> None:
        self._write(self._session.get_one(ExperienceModel, experience_id), content, now)

    def delete(self, experience_id: UUID) -> None:
        self._session.execute(delete(ExperienceModel).where(ExperienceModel.id == experience_id))

    def _write(self, row: ExperienceModel, content: ExperienceDraft, now: datetime) -> None:
        row.organization = content.organization
        row.organization_url = content.organization_url
        row.role = content.role
        row.employment_type = content.employment_type
        row.location = content.location
        row.started_on = content.started_on
        row.ended_on = content.ended_on
        row.description_markdown = content.description_markdown
        row.updated_at = now
        self._session.add(row)
        self._session.flush()
        # Nothing else refers to an event, so all of them are written afresh.
        self._session.execute(
            delete(ExperienceEventModel).where(ExperienceEventModel.experience_id == row.id)
        )
        for order, event in enumerate(content.events):
            self._add_event(row.id, order, event)

    def _add_event(self, experience_id: UUID, order: int, event: EventRecord) -> None:
        row = ExperienceEventModel(
            experience_id=experience_id,
            title=event.title,
            format=event.format,
            venue=event.venue,
            started_on=event.started_on,
            ended_on=event.ended_on,
            description_markdown=event.description_markdown,
            sort_order=order,
        )
        self._session.add(row)
        self._session.flush()
        self._session.add_all(
            ExperienceEventPhotoModel(event_id=row.id, media_id=photo, sort_order=position)
            for position, photo in enumerate(event.photo_ids)
        )
        self._session.flush()


class SqlSkillStore:
    def __init__(self, session: Session) -> None:
        self._session = session

    def board(self) -> SkillBoard:
        uses = dict(
            self._session.execute(
                select(ProjectSkillModel.skill_id, func.count()).group_by(
                    ProjectSkillModel.skill_id
                )
            )
            .tuples()
            .all()
        )
        members: dict[UUID | None, list[ManagedSkill]] = defaultdict(list)
        for skill in self._session.scalars(
            select(SkillModel).order_by(SkillModel.sort_order, SkillModel.name, SkillModel.id)
        ):
            members[skill.category_id].append(
                ManagedSkill(skill.id, skill.slug, skill.name, uses.get(skill.id, 0))
            )
        groups = self._session.scalars(
            select(SkillCategoryModel).order_by(
                SkillCategoryModel.sort_order, SkillCategoryModel.name, SkillCategoryModel.id
            )
        )
        return SkillBoard(
            tuple(ManagedSkillGroup(g.id, g.name, tuple(members[g.id])) for g in groups),
            tuple(members[None]),
        )

    def save(self, draft: BoardDraft, new_slugs: Mapping[str, str], now: datetime) -> None:
        groups = {row.id: row for row in self._session.scalars(select(SkillCategoryModel))}
        skills = {row.id: row for row in self._session.scalars(select(SkillModel))}
        kept = [skill.id for skill in draft.skills if skill.id is not None]
        self._session.execute(delete(SkillModel).where(SkillModel.id.not_in(kept)))
        self._release_names((groups[g.id], g.name) for g in draft.groups if g.id is not None)
        self._release_names((skills[s.id], s.name) for s in draft.skills if s.id is not None)
        for order, group in enumerate(draft.groups):
            row = SkillCategoryModel(created_at=now) if group.id is None else groups[group.id]
            row.name = group.name
            row.sort_order = order
            row.updated_at = now
            self._session.add(row)
            self._session.flush()
            self._place(group.skills, row.id, skills, new_slugs, now)
        self._place(draft.unlisted, None, skills, new_slugs, now)
        # Last, once no skill is in them any more.
        gone = groups.keys() - {group.id for group in draft.groups}
        self._session.execute(delete(SkillCategoryModel).where(SkillCategoryModel.id.in_(gone)))
        self._session.expire_all()

    def _release_names(
        self, renames: Iterable[tuple[SkillCategoryModel | SkillModel, str]]
    ) -> None:
        """Let two entries swap names, which the unique index would refuse one row at a time."""
        for row, name in renames:
            if row.name != name:
                row.name = str(row.id)
        self._session.flush()

    def _place(
        self,
        drafts: tuple[SkillDraft, ...],
        category_id: UUID | None,
        existing: dict[UUID, SkillModel],
        new_slugs: Mapping[str, str],
        now: datetime,
    ) -> None:
        for order, draft in enumerate(drafts):
            row = (
                SkillModel(slug=new_slugs[draft.name], created_at=now)
                if draft.id is None
                else existing[draft.id]
            )
            row.name = draft.name
            row.category_id = category_id
            row.sort_order = order
            row.updated_at = now
            self._session.add(row)
        self._session.flush()
