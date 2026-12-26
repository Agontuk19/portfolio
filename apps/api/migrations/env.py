"""Alembic environment. Migrations always run against a live database."""

import logging

from alembic import context
from sqlalchemy import text

# Importing the models registers their tables with the metadata.
from portfolio_api.modules.identity.infrastructure import models as _identity_models  # noqa: F401
from portfolio_api.modules.insights.infrastructure import models as _insights_models  # noqa: F401
from portfolio_api.modules.media.infrastructure import models as _media_models  # noqa: F401
from portfolio_api.modules.portfolio.infrastructure import models as _portfolio_models  # noqa: F401
from portfolio_api.shared import audit as _audit  # noqa: F401
from portfolio_api.shared import rate_limiting as _rate_limiting  # noqa: F401
from portfolio_api.shared.config import load_settings
from portfolio_api.shared.database import Base, create_database_engine
from portfolio_api.shared.logging import configure_logging


def run_migrations() -> None:
    if context.is_offline_mode():
        raise RuntimeError("Offline migrations are not supported.")
    settings = load_settings()
    # Tests run migrations in process and keep their own logging.
    if not logging.getLogger().hasHandlers():
        configure_logging(settings.log_level)
    if any("-pooler." in (host["host"] or "") for host in settings.database_url.hosts()):
        raise RuntimeError("Migrations need the direct database address, not the pooled one.")
    engine = create_database_engine(settings)
    with engine.connect() as connection:
        # Fail rather than block the site while waiting for a lock.
        connection.execute(text("SET lock_timeout = '5s'"))
        connection.commit()
        context.configure(
            connection=connection, target_metadata=Base.metadata, compare_server_default=True
        )
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


run_migrations()
