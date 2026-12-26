from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, Query
from pydantic import BaseModel, ConfigDict, Field

from portfolio_api.modules.portfolio.application import reading
from portfolio_api.modules.portfolio.application.reading import ImageCatalog, PublishedContent
from portfolio_api.modules.portfolio.dependencies import image_catalog, published_content
from portfolio_api.modules.portfolio.presentation.schemas import (
    ExperienceList,
    Profile,
    ProjectDetail,
    ProjectPage,
    SkillGroupList,
)
from portfolio_api.shared.columns import SLUG_PATTERN
from portfolio_api.shared.problems import Problem

router = APIRouter(tags=["portfolio"])

# FastAPI types its `responses` argument with Any.
_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": Problem, "description": "Missing or not published"}
}


class ProjectQuery(BaseModel):
    # Unknown parameters are rejected, as the API contract requires.
    model_config = ConfigDict(extra="forbid")

    skill: str | None = Field(default=None, max_length=80, pattern=SLUG_PATTERN)
    featured: bool | None = None
    page: int = Field(default=1, ge=1, le=100_000)
    page_size: int = Field(default=20, ge=1, le=100)


# FastAPI reads these at runtime, so they are plain assignments, not type statements.
Content = Annotated[PublishedContent, Depends(published_content)]
Images = Annotated[ImageCatalog, Depends(image_catalog)]


@router.get("/profile", operation_id="getProfile", responses=_NOT_FOUND)
def get_profile(content: Content, images: Images) -> Profile:
    """The owner's introduction and links. 404 until the profile is first saved."""
    return Profile.of(reading.get_profile(content, images))


@router.get("/projects", operation_id="listProjects")
def list_projects(
    content: Content, images: Images, query: Annotated[ProjectQuery, Query()]
) -> ProjectPage:
    """Published projects in the owner's order, then newest first."""
    where = reading.ProjectFilter(skill=query.skill, featured=query.featured)
    return ProjectPage.of(
        reading.list_projects(content, images, where, query.page, query.page_size)
    )


@router.get("/projects/{slug}", operation_id="getProject", responses=_NOT_FOUND)
def get_project(
    content: Content,
    images: Images,
    slug: Annotated[str, Path(max_length=80, pattern=SLUG_PATTERN)],
) -> ProjectDetail:
    return ProjectDetail.of(reading.get_project(content, images, slug))


@router.get("/skills", operation_id="listSkills")
def list_skills(content: Content) -> SkillGroupList:
    """Skills grouped by category. Skills without a category are left out."""
    return SkillGroupList.of(reading.list_skill_groups(content))


@router.get("/experiences", operation_id="listExperiences")
def list_experiences(content: Content, images: Images) -> ExperienceList:
    """Every role held, with its events: current ones first, then by latest start."""
    return ExperienceList.of(reading.list_experiences(content, images))
