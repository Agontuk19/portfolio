"""Projects as the owner sees them, drafts included. The use case decides when to commit."""

from collections import defaultdict
from typing import TYPE_CHECKING, cast

from sqlalchemy import delete, insert, select
from sqlalchemy.exc import IntegrityError

from portfolio_api.modules.portfolio.application.managing import (
    ManagedProject,
    ProjectDraft,
    SkillOption,
    SlugTakenError,
    Status,
)
from portfolio_api.modules.portfolio.infrastructure.models import (
    ProjectModel,
    ProjectSkillModel,
    SkillCategoryModel,
    SkillModel,
)

if TYPE_CHECKING:
    from datetime import datetime
    from uuid import UUID

    from sqlalchemy.orm import Session

_SLUG_CONSTRAINT = "uq_projects_slug"


class SqlProjectStore:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_all(self) -> list[ManagedProject]:
        rows = self._session.scalars(
            select(ProjectModel).order_by(
                ProjectModel.sort_order, ProjectModel.published_at.desc(), ProjectModel.id
            )
        ).all()
        skills: dict[UUID, list[UUID]] = defaultdict(list)
        for project_id, skill_id in self._session.execute(
            select(ProjectSkillModel.project_id, ProjectSkillModel.skill_id).order_by(
                ProjectSkillModel.sort_order
            )
        ):
            skills[project_id].append(skill_id)
        return [_managed(row, tuple(skills[row.id])) for row in rows]

    def find(self, project_id: UUID) -> ManagedProject | None:
        row = self._session.get(ProjectModel, project_id)
        if row is None:
            return None
        skills = self._session.scalars(
            select(ProjectSkillModel.skill_id)
            .where(ProjectSkillModel.project_id == project_id)
            .order_by(ProjectSkillModel.sort_order)
        )
        return _managed(row, tuple(skills))

    def add(self, content: ProjectDraft, now: datetime) -> UUID:
        row = ProjectModel(status="draft", created_at=now)
        self._write(row, content, now)
        return row.id

    def save(self, project_id: UUID, content: ProjectDraft, now: datetime) -> None:
        self._write(self._session.get_one(ProjectModel, project_id), content, now)

    def _write(self, row: ProjectModel, content: ProjectDraft, now: datetime) -> None:
        row.slug = content.slug
        row.title = content.title
        row.summary = content.summary
        row.body_markdown = content.body_markdown
        row.area = content.area
        row.role = content.role
        row.repository_url = content.repository_url
        row.demo_url = content.demo_url
        row.cover_media_id = content.cover_media_id
        row.started_on = content.started_on
        row.ended_on = content.ended_on
        row.is_featured = content.is_featured
        row.sort_order = content.sort_order
        row.updated_at = now
        self._session.add(row)
        try:
            self._session.flush()
        except IntegrityError as error:
            if _SLUG_CONSTRAINT in str(error.orig):
                raise SlugTakenError from error
            raise
        self._session.execute(
            delete(ProjectSkillModel).where(ProjectSkillModel.project_id == row.id)
        )
        if content.skill_ids:
            self._session.execute(
                insert(ProjectSkillModel),
                [
                    {"project_id": row.id, "skill_id": skill_id, "sort_order": order}
                    for order, skill_id in enumerate(content.skill_ids)
                ],
            )

    def set_status(self, project_id: UUID, status: Status, now: datetime) -> None:
        row = self._session.get_one(ProjectModel, project_id)
        row.status = status
        if status == "published" and row.published_at is None:
            row.published_at = now
        row.updated_at = now
        self._session.flush()

    def delete(self, project_id: UUID) -> None:
        self._session.execute(delete(ProjectModel).where(ProjectModel.id == project_id))

    def skills(self) -> list[SkillOption]:
        rows = self._session.execute(
            select(SkillModel.id, SkillModel.slug, SkillModel.name, SkillCategoryModel.name)
            .outerjoin(SkillCategoryModel, SkillModel.category_id == SkillCategoryModel.id)
            .order_by(
                SkillCategoryModel.sort_order.nulls_last(),
                SkillCategoryModel.name,
                SkillModel.sort_order,
                SkillModel.name,
            )
        )
        return [SkillOption(*row) for row in rows]


def _managed(row: ProjectModel, skill_ids: tuple[UUID, ...]) -> ManagedProject:
    return ManagedProject(
        id=row.id,
        content=ProjectDraft(
            slug=row.slug,
            title=row.title,
            summary=row.summary,
            body_markdown=row.body_markdown,
            area=row.area,
            role=row.role,
            repository_url=row.repository_url,
            demo_url=row.demo_url,
            cover_media_id=row.cover_media_id,
            started_on=row.started_on,
            ended_on=row.ended_on,
            is_featured=row.is_featured,
            sort_order=row.sort_order,
            skill_ids=skill_ids,
        ),
        # A check constraint allows nothing else.
        status=cast("Status", row.status),
        published_at=row.published_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )
