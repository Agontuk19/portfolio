"""Composition for the insights module: binds its ports to implementations."""

from functools import partial
from typing import TYPE_CHECKING, Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from portfolio_api.modules.insights.application.reading import ReadVisits, SystemProbe
from portfolio_api.modules.insights.application.recording import RecordVisit
from portfolio_api.modules.insights.infrastructure.system import SqlSystemProbe
from portfolio_api.modules.insights.infrastructure.visits import SqlVisits
from portfolio_api.modules.portfolio.public import is_published_project, project_titles
from portfolio_api.shared.database import request_session
from portfolio_api.shared.rate_limiting import SqlAttempts

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.shared.addresses import AddressHasher

# FastAPI reads this at runtime, so it is a plain assignment, not a type statement.
Database = Annotated[Session, Depends(request_session)]


def address_hasher(request: Request) -> AddressHasher:
    found: AddressHasher = request.app.state.address_hasher
    return found


def record_visit(database: Database) -> RecordVisit:
    return RecordVisit(
        SqlVisits(database),
        SqlAttempts(database),
        partial(is_published_project, database),
        database,
    )


def read_visits(database: Database) -> ReadVisits:
    return ReadVisits(SqlVisits(database), partial(project_titles, database))


def system_probe(database: Database) -> SystemProbe:
    return SqlSystemProbe(database)


def forget_visitors(database: Session, now: datetime) -> None:
    """Delete who came on earlier days. Only the totals stay."""
    SqlVisits(database).forget_visitors_before(now.date())
    database.commit()
