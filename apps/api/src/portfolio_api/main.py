"""Application factory and composition root."""

from contextlib import asynccontextmanager
from typing import TYPE_CHECKING

from fastapi import FastAPI

from portfolio_api.health import create_health_router
from portfolio_api.modules.media.dependencies import create_storage
from portfolio_api.modules.media.presentation.router import router as media_router
from portfolio_api.modules.portfolio.presentation.router import router as portfolio_router
from portfolio_api.shared.config import Settings, load_settings
from portfolio_api.shared.database import create_database_engine, create_session_factory
from portfolio_api.shared.logging import configure_logging
from portfolio_api.shared.problems import document_problems, install_problem_handlers
from portfolio_api.shared.tracing import TraceContextMiddleware

if TYPE_CHECKING:
    from collections.abc import AsyncIterator


API_PREFIX = "/api/v1"


def build_app(settings: Settings) -> FastAPI:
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
    app.add_middleware(TraceContextMiddleware)
    install_problem_handlers(app)
    app.include_router(create_health_router(engine))
    for router in (portfolio_router, media_router):
        app.include_router(router, prefix=API_PREFIX)
    document_problems(app)
    return app


def create_app() -> FastAPI:
    """Entry point for Uvicorn."""
    settings = load_settings()
    configure_logging(settings.log_level)
    return build_app(settings)
