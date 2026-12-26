"""What the owner sees about visits and the system."""

from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING, Protocol

from portfolio_api.modules.insights.domain.visits import project_slug

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Mapping, Sequence
    from datetime import date, datetime

TOP_PAGES = 5
TOP_COUNTRIES = 5
RECENT_EVENTS = 5
RECENT_ALERTS = 3
ALERT_AGE = timedelta(days=7)


@dataclass(frozen=True)
class Period:
    """Inclusive on both ends."""

    first: date
    last: date


@dataclass(frozen=True)
class DayCount:
    date: date
    visitors: int
    views: int


@dataclass(frozen=True)
class PageCount:
    path: str
    # None for the site's fixed pages and for projects that no longer exist.
    title: str | None
    views: int


@dataclass(frozen=True)
class VisitSummary:
    visitors: int
    # None until counting covers the whole period before this one.
    visitors_before: int | None
    views: int
    counting_since: date | None
    by_day: Sequence[DayCount]
    pages: Sequence[PageCount]
    # Visits that began elsewhere, so without moves between the site's own pages.
    sources: Mapping[str, int]
    countries: Mapping[str, int]
    devices: Mapping[str, int]


class VisitTotals(Protocol):
    def first_day(self) -> date | None: ...

    def views_by_day(self, period: Period) -> dict[date, int]: ...

    def visitors_by_day(self, period: Period) -> dict[date, int]: ...

    def views_by_page(self, period: Period, limit: int) -> dict[str, int]:
        """The most viewed pages, most viewed first."""
        ...

    def arrivals_by_source(self, period: Period) -> dict[str, int]: ...

    def visitors_by_country(self, period: Period, limit: int) -> dict[str, int]: ...

    def visitors_by_device(self, period: Period) -> dict[str, int]: ...


@dataclass(frozen=True)
class ReadVisits:
    totals: VisitTotals
    project_titles: Callable[[Collection[str]], Mapping[str, str]]

    def __call__(self, days: int, today: date) -> VisitSummary:
        period = Period(today - timedelta(days=days - 1), today)
        before = Period(period.first - timedelta(days=days), period.first - timedelta(days=1))
        visitors, views = self.totals.visitors_by_day(period), self.totals.views_by_day(period)
        since = self.totals.first_day()
        return VisitSummary(
            visitors=sum(visitors.values()),
            visitors_before=(
                sum(self.totals.visitors_by_day(before).values())
                if since is not None and since <= before.first
                else None
            ),
            views=sum(views.values()),
            counting_since=since,
            by_day=[
                DayCount(day, visitors.get(day, 0), views.get(day, 0))
                for day in (period.first + timedelta(days=index) for index in range(days))
            ],
            pages=self._pages(period),
            sources=self.totals.arrivals_by_source(period),
            countries=self.totals.visitors_by_country(period, TOP_COUNTRIES),
            devices=self.totals.visitors_by_device(period),
        )

    def _pages(self, period: Period) -> list[PageCount]:
        views = self.totals.views_by_page(period, TOP_PAGES)
        slugs = {path: slug for path in views if (slug := project_slug(path)) is not None}
        titles = self.project_titles(slugs.values())
        return [
            PageCount(path, titles.get(slugs.get(path, "")), count) for path, count in views.items()
        ]


@dataclass(frozen=True)
class SecurityEvent:
    event_type: str
    details: Mapping[str, str | bool]
    created_at: datetime


@dataclass(frozen=True)
class SystemStatus:
    database_ms: float
    database_bytes: int
    media_bytes: int
    # None until the daily cleanup has run once.
    last_maintenance_at: datetime | None
    # None if there was none within the audit log's retention.
    last_export_at: datetime | None
    events: Sequence[SecurityEvent]
    # Signs of someone else trying to sign in, from the last days.
    alerts: Sequence[SecurityEvent]


class SystemProbe(Protocol):
    def response_ms(self) -> float: ...

    def database_bytes(self) -> int: ...

    def media_bytes(self) -> int: ...

    def last_maintenance(self) -> datetime | None: ...

    def last_export(self) -> datetime | None: ...

    def recent_events(self, limit: int) -> list[SecurityEvent]: ...

    def suspicious_events(self, since: datetime, limit: int) -> list[SecurityEvent]: ...


def read_system(probe: SystemProbe, now: datetime) -> SystemStatus:
    return SystemStatus(
        database_ms=probe.response_ms(),
        database_bytes=probe.database_bytes(),
        media_bytes=probe.media_bytes(),
        last_maintenance_at=probe.last_maintenance(),
        last_export_at=probe.last_export(),
        events=probe.recent_events(RECENT_EVENTS),
        alerts=probe.suspicious_events(now - ALERT_AGE, RECENT_ALERTS),
    )
