"""Counts visits. Nothing stored tells who came."""

from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING, Protocol

from portfolio_api.modules.insights.domain.visits import is_page, project_slug
from portfolio_api.shared.errors import RateLimitedError
from portfolio_api.shared.limits import Limit

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import date, datetime

    from portfolio_api.modules.insights.domain.visits import Device, Source
    from portfolio_api.shared.limits import Attempt

PER_ADDRESS = Limit("page_view_ip", 120, timedelta(minutes=1))


@dataclass(frozen=True)
class Visit:
    path: str
    source: Source
    device: Device
    country: str
    # Keyed hashes: of the address, and of the visitor for this day only.
    address: bytes
    visitor: bytes


class VisitCounters(Protocol):
    def add_view(self, day: date, path: str, source: Source) -> None: ...

    def is_first_visit(self, day: date, visitor: bytes) -> bool:
        """Remember the visitor for the day. False if they were already here."""
        ...

    def add_visitor(self, day: date, country: str, device: Device) -> None: ...


class Attempts(Protocol):
    def count(self, limit: Limit, subject: bytes, now: datetime) -> Attempt: ...


class Transaction(Protocol):
    def commit(self) -> None: ...


@dataclass(frozen=True)
class RecordVisit:
    counters: VisitCounters
    attempts: Attempts
    is_published: Callable[[str], bool]
    transaction: Transaction

    def __call__(self, visit: Visit, now: datetime) -> None:
        attempt = self.attempts.count(PER_ADDRESS, visit.address, now)
        if attempt.number > PER_ADDRESS.maximum:
            raise RateLimitedError(attempt.retry_after)
        if not self._exists(visit.path):
            # Otherwise anyone could fill the table with invented addresses.
            return
        day = now.date()
        self.counters.add_view(day, visit.path, visit.source)
        if self.counters.is_first_visit(day, visit.visitor):
            self.counters.add_visitor(day, visit.country, visit.device)
        self.transaction.commit()

    def _exists(self, path: str) -> bool:
        slug = project_slug(path)
        return is_page(path) or (slug is not None and self.is_published(slug))
