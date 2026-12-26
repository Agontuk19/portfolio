"""The owner's endpoints for About, Research, Experience and Skills.

None of these has a draft state: what is saved is what visitors see.
"""

from datetime import datetime
from typing import Annotated, Any
from uuid import UUID  # noqa: TC003 -- FastAPI reads annotations at runtime

from fastapi import APIRouter, Depends, Response

from portfolio_api.modules.portfolio.application.managing_experiences import ManageExperiences
from portfolio_api.modules.portfolio.application.managing_profile import ManageProfile
from portfolio_api.modules.portfolio.application.managing_skills import ManageSkills
from portfolio_api.modules.portfolio.dependencies import (
    manage_experiences,
    manage_profile,
    manage_skills,
)
from portfolio_api.modules.portfolio.presentation.admin_section_schemas import (
    AboutText,
    AdminSkillBoard,
    ExperienceInput,
    ResearchList,
    SkillBoardInput,
)
from portfolio_api.modules.portfolio.presentation.schemas import Experience, ExperienceList
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.problems import Problem

sections_router = APIRouter(tags=["portfolio admin"])

# FastAPI types its `responses` argument with Any.
_NO_PROFILE: dict[int | str, dict[str, Any]] = {
    404: {"model": Problem, "description": "The profile has not been saved yet"}
}
_NO_EXPERIENCE: dict[int | str, dict[str, Any]] = {
    404: {"model": Problem, "description": "No such experience"}
}
_IN_USE: dict[int | str, dict[str, Any]] = {
    409: {"model": Problem, "description": "A removed skill is still used by a project"}
}
# FastAPI reads these at runtime, so they are plain assignments, not type statements.
Profile = Annotated[ManageProfile, Depends(manage_profile)]
Experiences = Annotated[ManageExperiences, Depends(manage_experiences)]
Skills = Annotated[ManageSkills, Depends(manage_skills)]
Now = Annotated[datetime, Depends(current_time)]


@sections_router.get("/about", operation_id="getAdminAbout", responses=_NO_PROFILE)
def get_about(profile: Profile) -> AboutText:
    return AboutText(about_markdown=profile.get().about_markdown)


@sections_router.put("/about", operation_id="saveAbout", responses=_NO_PROFILE)
def save_about(body: AboutText, profile: Profile, now: Now) -> AboutText:
    saved = profile.save_about(body.about_markdown, now)
    return AboutText(about_markdown=saved.about_markdown)


@sections_router.get("/research", operation_id="getAdminResearch", responses=_NO_PROFILE)
def get_research(profile: Profile) -> ResearchList:
    return ResearchList.of(profile.get().research)


@sections_router.put("/research", operation_id="saveResearch", responses=_NO_PROFILE)
def save_research(body: ResearchList, profile: Profile, now: Now) -> ResearchList:
    """Replace the whole list. Its order is the display order."""
    return ResearchList.of(profile.save_research(body.to_works(), now).research)


@sections_router.get("/experiences", operation_id="listAdminExperiences")
def list_experiences(experiences: Experiences) -> ExperienceList:
    """Every experience, in the order visitors see them."""
    return ExperienceList.of(experiences.list_all())


@sections_router.post("/experiences", operation_id="createExperience", status_code=201)
def create_experience(
    body: ExperienceInput, experiences: Experiences, now: Now, response: Response
) -> Experience:
    created = Experience.of(experiences.create(body.to_draft(), now))
    response.headers["Location"] = f"/api/v1/admin/experiences/{created.id}"
    return created


@sections_router.get(
    "/experiences/{experience_id}", operation_id="getAdminExperience", responses=_NO_EXPERIENCE
)
def get_experience(experience_id: UUID, experiences: Experiences) -> Experience:
    return Experience.of(experiences.get(experience_id))


@sections_router.put(
    "/experiences/{experience_id}", operation_id="saveExperience", responses=_NO_EXPERIENCE
)
def save_experience(
    experience_id: UUID, body: ExperienceInput, experiences: Experiences, now: Now
) -> Experience:
    """Replace every field and every event."""
    return Experience.of(experiences.save(experience_id, body.to_draft(), now))


@sections_router.delete(
    "/experiences/{experience_id}",
    operation_id="deleteExperience",
    status_code=204,
    responses=_NO_EXPERIENCE,
)
def delete_experience(experience_id: UUID, experiences: Experiences, now: Now) -> None:
    experiences.delete(experience_id, now)


@sections_router.get("/skill-board", operation_id="getSkillBoard")
def get_skill_board(skills: Skills) -> AdminSkillBoard:
    """Every group with its skills, and the skills that the site leaves out."""
    return AdminSkillBoard.of(skills.board())


@sections_router.put("/skill-board", operation_id="saveSkillBoard", responses=_IN_USE)
def save_skill_board(body: SkillBoardInput, skills: Skills, now: Now) -> AdminSkillBoard:
    """Replace the whole arrangement. New skills get an address made from their name."""
    return AdminSkillBoard.of(skills.save(body.to_draft(), now))
