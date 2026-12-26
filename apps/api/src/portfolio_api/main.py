"""Application factory and composition root."""

from contextlib import asynccontextmanager
from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends, FastAPI

from portfolio_api.health import create_health_router
from portfolio_api.modules.identity.dependencies import create_credentials, current_session
from portfolio_api.modules.identity.presentation.router import maintenance_router, never_store
from portfolio_api.modules.identity.presentation.router import router as identity_router
from portfolio_api.modules.insights.dependencies import forget_visitors
from portfolio_api.modules.insights.presentation.router import admin_router as insights_admin
from portfolio_api.modules.insights.presentation.router import router as insights_router
from portfolio_api.modules.media.dependencies import create_storage
from portfolio_api.modules.media.presentation.admin_router import admin_router as media_admin
from portfolio_api.modules.media.presentation.router import router as media_router
from portfolio_api.modules.portfolio.presentation.admin_router import (
    admin_router as portfolio_admin,
)
from portfolio_api.modules.portfolio.presentation.admin_sections_router import sections_router
from portfolio_api.modules.portfolio.presentation.router import router as portfolio_router
from portfolio_api.modules.portfolio.public import media_uses, site_name
from portfolio_api.shared.addresses import AddressHasher
from portfolio_api.shared.config import ServerSettings, load_server_settings
from portfolio_api.shared.database import create_database_engine, create_session_factory
from portfolio_api.shared.logging import configure_logging
from portfolio_api.shared.problems import Problem, document_problems, install_problem_handlers
from portfolio_api.shared.tracing import TraceContextMiddleware

if TYPE_CHECKING:
    from collections.abc import AsyncIterator


API_PREFIX = "/api/v1"


def build_app(settings: ServerSettings) -> FastAPI:
    """Assemble the application. Opens no connection and changes no global state."""
    engine = create_database_engine(settings)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        engine.dispose()

    app = FastAPI(
        title="Portfolio API",
        version="1",
        lifespan=lifespan,
        # Interactive documentation is a development aid only.
        docs_url=None if settings.is_deployed else "/docs",
        redoc_url=None,
        openapi_url=None if settings.is_deployed else "/openapi.json",
    )
    app.state.session_factory = create_session_factory(engine)
    app.state.media_storage = create_storage(settings)
    app.state.credentials = create_credentials(settings)
    app.state.site_name = site_name
    app.state.address_hasher = AddressHasher(settings.address_hash_key.get_secret_value())
    app.state.media_uses = media_uses
    app.state.forget_visitors = forget_visitors
    app.add_middleware(TraceContextMiddleware)
    install_problem_handlers(app)
    app.include_router(create_health_router(engine))
    app.include_router(maintenance_router)
    # Every administrative endpoint goes in here, so that none can miss the session check.
    admin_router = APIRouter(
        prefix="/admin",
        dependencies=[Depends(current_session), Depends(never_store)],
        responses={401: {"model": Problem, "description": "Not signed in"}},
    )
    for router in (portfolio_admin, sections_router, media_admin, insights_admin):
        admin_router.include_router(router)
    for router in (
        identity_router,
        admin_router,
        portfolio_router,
        media_router,
        insights_router,
    ):
        app.include_router(router, prefix=API_PREFIX)
    document_problems(app)
    return app


def create_app() -> FastAPI:
    """Entry point for Uvicorn."""
    settings = load_server_settings()
    configure_logging(settings.log_level)
    return build_app(settings)
