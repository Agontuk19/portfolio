"""The owner's endpoints. `main.py` mounts them where a session is required."""

from datetime import datetime
from typing import Annotated, Any
from uuid import UUID  # noqa: TC003 -- FastAPI reads annotations at runtime

from fastapi import APIRouter, Depends, Response

from portfolio_api.modules.portfolio.application.managing import ManageProjects
from portfolio_api.modules.portfolio.dependencies import manage_projects
from portfolio_api.modules.portfolio.presentation.admin_schemas import (
    AdminProject,
    AdminProjectList,
    AdminProjectListItem,
    ProjectInput,
    SkillChoice,
    SkillChoiceList,
)
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.problems import Problem

admin_router = APIRouter(tags=["portfolio admin"])

# FastAPI types its `responses` argument with Any.
_MISSING: dict[int | str, dict[str, Any]] = {
    404: {"model": Problem, "description": "No such project"}
}
_CONFLICT: dict[int | str, dict[str, Any]] = {
    409: {
        "model": Problem,
        "description": "The address is taken or can no longer change, or the home page is full",
    }
}
# FastAPI reads these at runtime, so they are plain assignments, not type statements.
Projects = Annotated[ManageProjects, Depends(manage_projects)]
Now = Annotated[datetime, Depends(current_time)]


@admin_router.get("/projects", operation_id="listAdminProjects")
def list_projects(projects: Projects) -> AdminProjectList:
    """Every project, drafts included, in the order visitors see them."""
    return AdminProjectList(items=[AdminProjectListItem.of(item) for item in projects.list_all()])


@admin_router.post("/projects", operation_id="createProject", status_code=201, responses=_CONFLICT)
def create_project(
    body: ProjectInput, projects: Projects, now: Now, response: Response
) -> AdminProject:
    """Create a draft."""
    created = AdminProject.of(projects.create(body.to_draft(), now))
    response.headers["Location"] = f"/api/v1/admin/projects/{created.id}"
    return created


@admin_router.get("/projects/{project_id}", operation_id="getAdminProject", responses=_MISSING)
def get_project(project_id: UUID, projects: Projects) -> AdminProject:
    return AdminProject.of(projects.get(project_id))


@admin_router.put(
    "/projects/{project_id}", operation_id="saveProject", responses=_MISSING | _CONFLICT
)
def save_project(
    project_id: UUID, body: ProjectInput, projects: Projects, now: Now
) -> AdminProject:
    """Replace every editable field. A published project changes at once."""
    return AdminProject.of(projects.save(project_id, body.to_draft(), now))


@admin_router.delete(
    "/projects/{project_id}", operation_id="deleteProject", status_code=204, responses=_MISSING
)
def delete_project(project_id: UUID, projects: Projects, now: Now) -> None:
    projects.delete(project_id, now)


@admin_router.post(
    "/projects/{project_id}/publish", operation_id="publishProject", responses=_MISSING
)
def publish_project(project_id: UUID, projects: Projects, now: Now) -> AdminProject:
    return AdminProject.of(projects.set_status(project_id, "published", now))


@admin_router.post(
    "/projects/{project_id}/unpublish", operation_id="unpublishProject", responses=_MISSING
)
def unpublish_project(project_id: UUID, projects: Projects, now: Now) -> AdminProject:
    return AdminProject.of(projects.set_status(project_id, "draft", now))


@admin_router.get("/skills", operation_id="listAdminSkills")
def list_skills(projects: Projects) -> SkillChoiceList:
    """Every skill, including those without a category."""
    return SkillChoiceList(items=[SkillChoice.of(skill) for skill in projects.store.skills()])
