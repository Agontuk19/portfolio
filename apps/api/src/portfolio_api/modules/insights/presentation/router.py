from datetime import datetime
from enum import IntEnum
from ipaddress import IPv4Address, IPv6Address  # noqa: TC003 -- FastAPI reads annotations at runtime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Query

from portfolio_api.modules.insights.application.reading import ReadVisits, SystemProbe, read_system
from portfolio_api.modules.insights.application.recording import RecordVisit, Visit
from portfolio_api.modules.insights.dependencies import (
    address_hasher,
    read_visits,
    record_visit,
    system_probe,
)
from portfolio_api.modules.insights.presentation.schemas import (
    PageViewInput,
    SystemInfo,
    VisitStatistics,
)
from portfolio_api.shared.addresses import AddressHasher  # noqa: TC001 -- FastAPI reads annotations at runtime
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.problems import Problem

router = APIRouter(tags=["insights"])
# `main.py` mounts it where a session is required.
admin_router = APIRouter(tags=["insights admin"])

# FastAPI types its `responses` argument with Any.
_LIMITED: dict[int | str, dict[str, Any]] = {
    429: {"model": Problem, "description": "Too many page views"}
}
# FastAPI reads this at runtime, so it is a plain assignment, not a type statement.
Now = Annotated[datetime, Depends(current_time)]


class Days(IntEnum):
    """The periods the owner can choose."""

    WEEK = 7
    MONTH = 30
    YEAR = 365


@router.post("/page-views", operation_id="recordPageView", status_code=204, responses=_LIMITED)
def record_page_view(
    body: PageViewInput,
    address: Annotated[IPv4Address | IPv6Address, Header(alias="X-Client-IP")],
    record: Annotated[RecordVisit, Depends(record_visit)],
    hasher: Annotated[AddressHasher, Depends(address_hasher)],
    now: Now,
    agent: Annotated[str, Header(alias="X-Client-Agent", max_length=512)] = "",
) -> None:
    """Count a view. Unknown pages are ignored. The address and browser are never stored."""
    record(
        Visit(
            path=body.path,
            source=body.source_type,
            device=body.device,
            country=body.country,
            address=hasher(address),
            visitor=hasher.visitor(address, agent, now.date()),
        ),
        now,
    )


@admin_router.get("/visits", operation_id="getVisits")
def get_visits(
    read: Annotated[ReadVisits, Depends(read_visits)],
    now: Now,
    days: Annotated[Days, Query()] = Days.MONTH,
) -> VisitStatistics:
    """Visits in the last days, today included. Days are in UTC."""
    return VisitStatistics.of(read(days, now.date()))


@admin_router.get("/system", operation_id="getSystem")
def get_system(probe: Annotated[SystemProbe, Depends(system_probe)], now: Now) -> SystemInfo:
    """How the database and storage are doing, and recent security events."""
    return SystemInfo.of(read_system(probe, now))
