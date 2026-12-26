"""Database engine and declarative base."""

from typing import TYPE_CHECKING

import certifi
from fastapi import Request  # noqa: TC002 -- FastAPI reads dependency annotations at runtime
from sqlalchemy import MetaData, create_engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine

    from portfolio_api.shared.config import Settings

# Overrides whatever the address asks for, because Neon's own addresses skip verification.
# psycopg bundles its own OpenSSL, which does not find the system's certificates.
VERIFIED_TLS = {"sslmode": "verify-full", "sslrootcert": certifi.where()}


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "pk": "pk_%(table_name)s",
            "fk": "fk_%(table_name)s_%(column_0_N_name)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        }
    )


def create_database_engine(settings: Settings) -> Engine:
    """Create the engine without connecting. The pool size follows ADR-0009."""
    connect_args: dict[str, object] = {
        "connect_timeout": 5,
        # The pooler gives each transaction any server connection, so none may be prepared on one.
        "prepare_threshold": None,
    }
    if settings.is_deployed:
        connect_args |= VERIFIED_TLS
    return create_engine(
        make_url(str(settings.database_url)).set(drivername="postgresql+psycopg"),
        pool_size=3,
        max_overflow=1,
        pool_timeout=5,
        pool_pre_ping=True,
        # Errors end up in logs, where the values of a statement do not belong.
        hide_parameters=True,
        connect_args=connect_args,
    )


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    # Results stay readable after commit, when the use case maps them to its own types.
    return sessionmaker(engine, expire_on_commit=False)


def request_session(request: Request) -> Iterator[Session]:
    """One session per request, closed afterwards. Use cases decide when to commit."""
    factory: sessionmaker[Session] = request.app.state.session_factory
    with factory() as session:
        yield session
