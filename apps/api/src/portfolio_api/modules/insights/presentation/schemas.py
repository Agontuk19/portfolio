from datetime import date, datetime
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from portfolio_api.modules.insights.application.reading import (  # noqa: TC001 -- Pydantic reads annotations at runtime
    SecurityEvent,
    SystemStatus,
    VisitSummary,
)
from portfolio_api.modules.insights.domain.visits import UNKNOWN_COUNTRY, Device, Source


class PageViewInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    path: Annotated[str, Field(max_length=200)]
    source_type: Source
    device: Device
    country: Annotated[str, StringConstraints(pattern="^[A-Z]{2}$")] = UNKNOWN_COUNTRY


class DayVisits(BaseModel):
    date: date
    visitors: int
    views: int


class PageVisits(BaseModel):
    path: str
    title: Annotated[str | None, Field(description="The project's title, if it is one")]
    views: int


class NamedCount(BaseModel):
    name: str
    count: int


class VisitStatistics(BaseModel):
    visitors: Annotated[int, Field(description="People per day, added up")]
    visitors_before: Annotated[
        int | None, Field(description="In the period before. Null if it was not fully counted.")
    ]
    views: int
    counting_since: date | None
    by_day: list[DayVisits]
    pages: list[PageVisits]
    sources: list[NamedCount]
    countries: Annotated[list[NamedCount], Field(description="Country codes. XX is unknown.")]
    devices: list[NamedCount]

    @classmethod
    def of(cls, summary: VisitSummary) -> Self:
        def named(counts: dict[str, int]) -> list[NamedCount]:
            return [NamedCount(name=name, count=count) for name, count in counts.items()]

        return cls(
            visitors=summary.visitors,
            visitors_before=summary.visitors_before,
            views=summary.views,
            counting_since=summary.counting_since,
            by_day=[
                DayVisits(date=day.date, visitors=day.visitors, views=day.views)
                for day in summary.by_day
            ],
            pages=[
                PageVisits(path=page.path, title=page.title, views=page.views)
                for page in summary.pages
            ],
            sources=named(dict(summary.sources)),
            countries=named(dict(summary.countries)),
            devices=named(dict(summary.devices)),
        )


class SecurityEventInfo(BaseModel):
    event_type: str
    details: dict[str, str | bool]
    created_at: datetime

    @classmethod
    def of(cls, event: SecurityEvent) -> Self:
        return cls(
            event_type=event.event_type,
            details=dict(event.details),
            created_at=event.created_at,
        )


class SystemInfo(BaseModel):
    database_ms: float
    database_bytes: int
    media_bytes: int
    last_maintenance_at: datetime | None
    last_export_at: datetime | None
    events: list[SecurityEventInfo]
    alerts: list[SecurityEventInfo]

    @classmethod
    def of(cls, status: SystemStatus) -> Self:
        return cls(
            database_ms=status.database_ms,
            database_bytes=status.database_bytes,
            media_bytes=status.media_bytes,
            last_maintenance_at=status.last_maintenance_at,
            last_export_at=status.last_export_at,
            events=[SecurityEventInfo.of(event) for event in status.events],
            alerts=[SecurityEventInfo.of(event) for event in status.alerts],
        )
