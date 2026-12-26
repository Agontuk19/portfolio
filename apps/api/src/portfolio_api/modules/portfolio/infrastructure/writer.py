"""Writes imported content. The use case decides when to commit."""

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import delete, insert, select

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

    from sqlalchemy.orm import Session

    from portfolio_api.modules.portfolio.application.importing import (
        CategoryContent,
        EventContent,
        ExperienceContent,
        ImageSource,
        ProfileContent,
        ProjectContent,
        SkillContent,
    )


class SqlContentWriter:
    def __init__(self, session: Session) -> None:
        self._session = session

    def save_profile(
        self, profile: ProfileContent, portrait_id: UUID | None, resume_id: UUID | None
    ) -> None:
        row = self._session.scalar(select(SiteProfileModel)) or SiteProfileModel()
        row.display_name = profile.display_name
        row.headline = profile.headline
        row.roles = list(profile.roles)
        row.home_intro_markdown = profile.home_intro_markdown
        row.about_markdown = profile.about_markdown
        row.location = profile.location
        row.public_email = profile.public_email
        row.links = [{"label": link.label, "url": link.url} for link in profile.links]
        row.research = [{"title": work.title, "status": work.status} for work in profile.research]
        row.portrait_media_id = portrait_id
        row.resume_media_id = resume_id
        row.updated_at = datetime.now(UTC)
        self._session.add(row)
        self._session.flush()

    def replace_categories(self, categories: tuple[CategoryContent, ...]) -> dict[str, UUID]:
        existing = {
            row.name.lower(): row for row in self._session.scalars(select(SkillCategoryModel))
        }
        ids: dict[str, UUID] = {}
        for category in categories:
            row = existing.get(category.name.lower()) or SkillCategoryModel()
            row.name = category.name
            row.sort_order = category.sort_order
            row.updated_at = datetime.now(UTC)
            self._session.add(row)
            self._session.flush()
            ids[category.name.lower()] = row.id
        return ids

    def replace_skills(
        self, skills: tuple[SkillContent, ...], categories: dict[str, UUID]
    ) -> dict[str, UUID]:
        existing = {row.slug: row for row in self._session.scalars(select(SkillModel))}
        ids: dict[str, UUID] = {}
        for skill in skills:
            row = existing.get(skill.slug) or SkillModel(slug=skill.slug)
            row.name = skill.name
            row.category_id = categories[skill.category.lower()] if skill.category else None
            row.sort_order = skill.sort_order
            row.updated_at = datetime.now(UTC)
            self._session.add(row)
            self._session.flush()
            ids[skill.slug] = row.id
        return ids

    def replace_projects(
        self,
        projects: tuple[ProjectContent, ...],
        covers: dict[str, UUID],
        skills: dict[str, UUID],
    ) -> None:
        self._session.execute(
            delete(ProjectModel).where(ProjectModel.slug.not_in([p.slug for p in projects]))
        )
        existing = {row.slug: row for row in self._session.scalars(select(ProjectModel))}
        for project in projects:
            row = existing.get(project.slug) or ProjectModel(slug=project.slug)
            row.title = project.title
            row.summary = project.summary
            row.body_markdown = project.body_markdown
            row.area = project.area
            row.role = project.role
            row.repository_url = project.repository_url
            row.demo_url = project.demo_url
            row.cover_media_id = covers.get(project.slug)
            row.started_on = project.started_on
            row.ended_on = project.ended_on
            row.is_featured = project.is_featured
            row.sort_order = project.sort_order
            row.status = "published" if project.published else "draft"
            # Set on first publication only, and never cleared.
            if project.published and row.published_at is None:
                row.published_at = datetime.now(UTC)
            row.updated_at = datetime.now(UTC)
            self._session.add(row)
            self._session.flush()
            self._session.execute(
                delete(ProjectSkillModel).where(ProjectSkillModel.project_id == row.id)
            )
            if project.skills:
                self._session.execute(
                    insert(ProjectSkillModel),
                    [
                        {"project_id": row.id, "skill_id": skills[slug], "sort_order": order}
                        for order, slug in enumerate(project.skills)
                    ],
                )

    def replace_experiences(
        self, experiences: tuple[ExperienceContent, ...], photos: dict[ImageSource, UUID]
    ) -> None:
        # Nothing outside refers to these rows and they have no natural key, so they are written
        # afresh. Their events and photo links go with them.
        self._session.execute(delete(ExperienceModel))
        for item in experiences:
            row = ExperienceModel(
                organization=item.organization,
                organization_url=item.organization_url,
                role=item.role,
                employment_type=item.employment_type,
                location=item.location,
                started_on=item.started_on,
                ended_on=item.ended_on,
                description_markdown=item.description_markdown,
            )
            self._session.add(row)
            self._session.flush()
            for order, event in enumerate(item.events):
                self._add_event(row.id, order, event, photos)

    def _add_event(
        self, experience_id: UUID, order: int, event: EventContent, photos: dict[ImageSource, UUID]
    ) -> None:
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
            ExperienceEventPhotoModel(event_id=row.id, media_id=photos[photo], sort_order=position)
            for position, photo in enumerate(event.photos)
        )
        self._session.flush()

    def remove_unlisted_skills_and_categories(
        self, skills: dict[str, UUID], categories: dict[str, UUID]
    ) -> None:
        self._session.execute(delete(SkillModel).where(SkillModel.id.not_in(skills.values())))
        self._session.execute(
            delete(SkillCategoryModel).where(SkillCategoryModel.id.not_in(categories.values()))
        )
