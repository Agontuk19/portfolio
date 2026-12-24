"""Health endpoints for the platform. They expose no detail beyond a status."""

from typing import TYPE_CHECKING, Literal

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from portfolio_api.shared.errors import UnavailableError
from portfolio_api.shared.problems import Problem

if TYPE_CHECKING:
    from sqlalchemy import Engine


class HealthStatus(BaseModel):
    status: Literal["ok"] = "ok"


def create_health_router(engine: Engine) -> APIRouter:
    router = APIRouter(prefix="/health", tags=["health"])

    @router.get("/live", operation_id="getLiveness")
    def get_liveness() -> HealthStatus:
        """The process responds. Checks no dependencies."""
        return HealthStatus()

    @router.get(
        "/ready",
        operation_id="getReadiness",
        responses={503: {"model": Problem, "description": "The database is unreachable"}},
    )
    def get_readiness() -> HealthStatus:
        """The database is reachable."""
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError as error:
            raise UnavailableError("The database is unreachable.") from error
        return HealthStatus()

    return router
