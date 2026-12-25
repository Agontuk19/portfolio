"""Queries for visitors. Every query filters out drafts."""

from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import exists, func, select

from portfolio_api.modules.portfolio.application.reading import (
    EventRecord,
    ExperienceRecord,
    Link,
    ProfileRecord,
    ProjectFilter,
    ProjectRecord,
    ResearchWork,
    SkillGroup,
    SkillRef,
)
from portfolio_api.modules.portfolio.infrastructure.models import (
    ExperienceEventModel,
    ExperienceEventPhotoModel,
    ExperienceModel,
    ProjectModel,
    ProjectSkillModel,
    SiteProfileModel,
    SkillCategoryModel,
    SkillModel,
)

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy import Select
    from sqlalchemy.orm import Session

PUBLISHED = "published"


class SqlPublishedContent:
    def __init__(self, session: Session) -> None:
        self._session = session

    def profile(self) -> ProfileRecord | None:
        row = self._session.scalar(select(SiteProfileModel))
        if row is None:
            return None
        return ProfileRecord(
            display_name=row.display_name,
            headline=row.headline,
            roles=tuple(str(role) for role in row.roles),
            home_intro_markdown=row.home_intro_markdown,
            about_markdown=row.about_markdown,
            location=row.location,
            public_email=row.public_email,
            links=tuple(Link(str(item["label"]), str(item["url"])) for item in row.links),
            research=tuple(
                ResearchWork(str(item["title"]), str(item["status"])) for item in row.research
            ),
            updated_at=row.updated_at,
            portrait_id=row.portrait_media_id,
            resume_id=row.resume_media_id,
        )

    def projects(
        self, where: ProjectFilter, offset: int, limit: int
    ) -> tuple[list[ProjectRecord], int]:
        query = select(ProjectModel).where(ProjectModel.status == PUBLISHED)
        if where.featured is not None:
            query = query.where(ProjectModel.is_featured.is_(where.featured))
        if where.skill is not None:
            query = query.where(
                exists()
                .where(ProjectSkillModel.project_id == ProjectModel.id)
                .where(ProjectSkillModel.skill_id == SkillModel.id)
                .where(SkillModel.slug == where.skill)
            )
        total = self._session.scalar(select(func.count()).select_from(query.subquery())) or 0
        rows = list(
            self._session.scalars(
                query.order_by(
                    ProjectModel.sort_order,
                    ProjectModel.published_at.desc(),
                    ProjectModel.id,
                )
                .offset(offset)
                .limit(limit)
            )
        )
        return self._records(rows), total

    def project(self, slug: str) -> ProjectRecord | None:
        row = self._session.scalar(
            select(ProjectModel).where(ProjectModel.slug == slug, ProjectModel.status == PUBLISHED)
        )
        return None if row is None else self._records([row])[0]

    def skill_groups(self) -> list[SkillGroup]:
        rows = self._session.execute(
            select(SkillCategoryModel.name, SkillModel.slug, SkillModel.name)
            .join(SkillModel, SkillModel.category_id == SkillCategoryModel.id)
            .order_by(
                SkillCategoryModel.sort_order,
                SkillCategoryModel.name,
                SkillCategoryModel.id,
                SkillModel.sort_order,
                SkillModel.name,
                SkillModel.id,
            )
        )
        groups: dict[str, list[SkillRef]] = {}
        for category, slug, name in rows:
            groups.setdefault(category, []).append(SkillRef(slug, name))
        # Categories without skills never appear, because of the inner join.
        return [SkillGroup(category, tuple(skills)) for category, skills in groups.items()]

    def experiences(self) -> list[ExperienceRecord]:
        rows = list(
            self._session.scalars(
                select(ExperienceModel).order_by(
                    # Current first, then the latest start.
                    ExperienceModel.ended_on.is_not(None),
                    ExperienceModel.started_on.desc(),
                    ExperienceModel.id,
                )
            )
        )
        events = self._events()
        return [
            ExperienceRecord(
                id=row.id,
                organization=row.organization,
                organization_url=row.organization_url,
                role=row.role,
                employment_type=row.employment_type,
                location=row.location,
                started_on=row.started_on,
                ended_on=row.ended_on,
                description_markdown=row.description_markdown,
                events=tuple(events[row.id]),
            )
            for row in rows
        ]

    def _events(self) -> dict[UUID, list[EventRecord]]:
        """Every event in the owner's order, by experience."""
        photos: dict[UUID, list[UUID]] = defaultdict(list)
        for photo in self._session.scalars(
            select(ExperienceEventPhotoModel).order_by(
                ExperienceEventPhotoModel.sort_order, ExperienceEventPhotoModel.media_id
            )
        ):
            photos[photo.event_id].append(photo.media_id)
        found: dict[UUID, list[EventRecord]] = defaultdict(list)
        for row in self._session.scalars(
            select(ExperienceEventModel).order_by(
                ExperienceEventModel.sort_order, ExperienceEventModel.id
            )
        ):
            found[row.experience_id].append(
                EventRecord(
                    title=row.title,
                    format=row.format,
                    venue=row.venue,
                    started_on=row.started_on,
                    ended_on=row.ended_on,
                    description_markdown=row.description_markdown,
                    photo_ids=tuple(photos[row.id]),
                )
            )
        return found

    def _skills_of(self, project_ids: list[UUID]) -> dict[UUID, list[SkillRef]]:
        found: dict[UUID, list[SkillRef]] = defaultdict(list)
        if not project_ids:
            return found
        query: Select[tuple[UUID, str, str]] = (
            select(ProjectSkillModel.project_id, SkillModel.slug, SkillModel.name)
            .join(SkillModel, SkillModel.id == ProjectSkillModel.skill_id)
            .where(ProjectSkillModel.project_id.in_(project_ids))
            .order_by(ProjectSkillModel.sort_order, SkillModel.name)
        )
        for project_id, slug, name in self._session.execute(query):
            found[project_id].append(SkillRef(slug, name))
        return found

    def _records(self, rows: list[ProjectModel]) -> list[ProjectRecord]:
        skills = self._skills_of([row.id for row in rows])
        return [
            ProjectRecord(
                slug=row.slug,
                title=row.title,
                summary=row.summary,
                body_markdown=row.body_markdown,
                area=row.area,
                role=row.role,
                repository_url=row.repository_url,
                demo_url=row.demo_url,
                started_on=row.started_on,
                ended_on=row.ended_on,
                is_featured=row.is_featured,
                # The check constraint guarantees this for published rows.
                published_at=row.published_at or row.created_at,
                updated_at=row.updated_at,
                skills=tuple(skills[row.id]),
                cover_id=row.cover_media_id,
            )
            for row in rows
        ]
