"""The portfolio module's interface. Other modules import only this file."""

from typing import TYPE_CHECKING

from sqlalchemy import literal, select

from portfolio_api.modules.portfolio.infrastructure.models import (
    ExperienceEventModel,
    ExperienceEventPhotoModel,
    ProjectModel,
    SiteProfileModel,
)

if TYPE_CHECKING:
    from collections.abc import Collection
    from uuid import UUID

    from sqlalchemy.orm import Session


def site_name(session: Session) -> str:
    """The name on the site, or nothing before the profile is first saved."""
    return session.scalar(select(SiteProfileModel.display_name)) or ""


def is_published_project(session: Session, slug: str) -> bool:
    found = session.scalar(
        select(ProjectModel.id).where(ProjectModel.slug == slug, ProjectModel.status == "published")
    )
    return found is not None


def project_titles(session: Session, slugs: Collection[str]) -> dict[str, str]:
    """The title of each project that exists."""
    rows = session.execute(
        select(ProjectModel.slug, ProjectModel.title).where(ProjectModel.slug.in_(slugs))
    )
    return {slug: title for slug, title in rows}  # noqa: C416 -- dict() does not accept typed rows


def media_uses(session: Session, media_ids: Collection[UUID]) -> dict[UUID, list[str]]:
    """The content that refers to each file, by name. Unused files are left out."""
    if not media_ids:
        return {}
    uses: dict[UUID, list[str]] = {}
    for column, name in (
        (ProjectModel.cover_media_id, ProjectModel.title),
        (SiteProfileModel.portrait_media_id, literal("Portrait")),
        (SiteProfileModel.resume_media_id, literal("Resume")),
    ):
        for media_id, title in session.execute(select(column, name).where(column.in_(media_ids))):
            uses.setdefault(media_id, []).append(title)
    photos = (
        select(ExperienceEventPhotoModel.media_id, ExperienceEventModel.title)
        .join(ExperienceEventModel, ExperienceEventModel.id == ExperienceEventPhotoModel.event_id)
        .where(ExperienceEventPhotoModel.media_id.in_(media_ids))
        .order_by(ExperienceEventModel.title)
    )
    for media_id, title in session.execute(photos):
        uses.setdefault(media_id, []).append(title)
    return uses
