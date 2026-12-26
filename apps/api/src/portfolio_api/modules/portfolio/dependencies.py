"""Composition for the portfolio module: binds its ports to implementations."""

from typing import TYPE_CHECKING, Annotated

from fastapi import Depends
from sqlalchemy.orm import Session  # noqa: TC002 -- FastAPI reads dependency annotations at runtime

from portfolio_api.modules.media.public import describe_images
from portfolio_api.modules.portfolio.application.managing import ManageProjects
from portfolio_api.modules.portfolio.application.managing_experiences import ManageExperiences
from portfolio_api.modules.portfolio.application.managing_profile import ManageProfile
from portfolio_api.modules.portfolio.application.managing_skills import ManageSkills
from portfolio_api.modules.portfolio.application.reading import (
    Image,
    ImageCatalog,
    PublishedContent,
)
from portfolio_api.modules.portfolio.infrastructure.managed import SqlProjectStore
from portfolio_api.modules.portfolio.infrastructure.managed_sections import (
    SqlExperienceStore,
    SqlProfileStore,
    SqlSkillStore,
)
from portfolio_api.modules.portfolio.infrastructure.published import SqlPublishedContent
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.database import request_session

if TYPE_CHECKING:
    from collections.abc import Iterable
    from uuid import UUID


def published_content(
    session: Annotated[Session, Depends(request_session)],
) -> PublishedContent:
    return SqlPublishedContent(session)


def image_catalog(session: Annotated[Session, Depends(request_session)]) -> ImageCatalog:
    def describe(ids: Iterable[UUID]) -> dict[UUID, Image]:
        return {
            image_id: Image(info.id, info.alt_text, info.width, info.height)
            for image_id, info in describe_images(session, ids).items()
        }

    return describe


def manage_projects(
    session: Annotated[Session, Depends(request_session)],
    images: Annotated[ImageCatalog, Depends(image_catalog)],
) -> ManageProjects:
    return ManageProjects(SqlProjectStore(session), images, SqlAuditLog(session), session)


def manage_profile(
    session: Annotated[Session, Depends(request_session)],
    content: Annotated[PublishedContent, Depends(published_content)],
) -> ManageProfile:
    return ManageProfile(SqlProfileStore(session), content, session)


def manage_experiences(
    session: Annotated[Session, Depends(request_session)],
    content: Annotated[PublishedContent, Depends(published_content)],
    images: Annotated[ImageCatalog, Depends(image_catalog)],
) -> ManageExperiences:
    return ManageExperiences(
        SqlExperienceStore(session), content, images, SqlAuditLog(session), session
    )


def manage_skills(session: Annotated[Session, Depends(request_session)]) -> ManageSkills:
    return ManageSkills(SqlSkillStore(session), SqlAuditLog(session), session)
