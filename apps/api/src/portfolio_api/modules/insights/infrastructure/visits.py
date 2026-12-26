from typing import TYPE_CHECKING

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from portfolio_api.modules.insights.infrastructure.models import (
    DailyVisitorModel,
    PageViewCountModel,
    VisitorCountModel,
)

if TYPE_CHECKING:
    from datetime import date

    from sqlalchemy.orm import Session

    from portfolio_api.modules.insights.application.reading import Period
    from portfolio_api.modules.insights.domain.visits import Device, Source


class SqlVisits:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add_view(self, day: date, path: str, source: Source) -> None:
        added = insert(PageViewCountModel).values(
            view_date=day, path=path, source_type=source, views=1
        )
        self._session.execute(
            added.on_conflict_do_update(
                index_elements=["view_date", "path", "source_type"],
                set_={"views": PageViewCountModel.views + 1},
            )
        )

    def is_first_visit(self, day: date, visitor: bytes) -> bool:
        added = insert(DailyVisitorModel).values(view_date=day, visitor_hash=visitor)
        found = self._session.scalar(
            added.on_conflict_do_nothing().returning(DailyVisitorModel.view_date)
        )
        return found is not None

    def add_visitor(self, day: date, country: str, device: Device) -> None:
        added = insert(VisitorCountModel).values(
            view_date=day, country=country, device=device, visitors=1
        )
        self._session.execute(
            added.on_conflict_do_update(
                index_elements=["view_date", "country", "device"],
                set_={"visitors": VisitorCountModel.visitors + 1},
            )
        )

    def forget_visitors_before(self, day: date) -> None:
        self._session.execute(delete(DailyVisitorModel).where(DailyVisitorModel.view_date < day))

    def first_day(self) -> date | None:
        return self._session.scalar(select(func.min(PageViewCountModel.view_date)))

    def views_by_day(self, period: Period) -> dict[date, int]:
        rows = self._session.execute(
            select(PageViewCountModel.view_date, func.sum(PageViewCountModel.views))
            .where(PageViewCountModel.view_date.between(period.first, period.last))
            .group_by(PageViewCountModel.view_date)
        )
        return {day: views for day, views in rows}  # noqa: C416 -- dict() does not accept typed rows

    def visitors_by_day(self, period: Period) -> dict[date, int]:
        rows = self._session.execute(
            select(VisitorCountModel.view_date, func.sum(VisitorCountModel.visitors))
            .where(VisitorCountModel.view_date.between(period.first, period.last))
            .group_by(VisitorCountModel.view_date)
        )
        return {day: visitors for day, visitors in rows}  # noqa: C416 -- see above

    def views_by_page(self, period: Period, limit: int) -> dict[str, int]:
        views = func.sum(PageViewCountModel.views)
        rows = self._session.execute(
            select(PageViewCountModel.path, views)
            .where(PageViewCountModel.view_date.between(period.first, period.last))
            .group_by(PageViewCountModel.path)
            .order_by(views.desc(), PageViewCountModel.path)
            .limit(limit)
        )
        return {path: count for path, count in rows}  # noqa: C416 -- see above

    def arrivals_by_source(self, period: Period) -> dict[str, int]:
        views = func.sum(PageViewCountModel.views)
        rows = self._session.execute(
            select(PageViewCountModel.source_type, views)
            .where(
                PageViewCountModel.view_date.between(period.first, period.last),
                PageViewCountModel.source_type != "internal",
            )
            .group_by(PageViewCountModel.source_type)
            .order_by(views.desc(), PageViewCountModel.source_type)
        )
        return {source: count for source, count in rows}  # noqa: C416 -- see above

    def visitors_by_country(self, period: Period, limit: int) -> dict[str, int]:
        visitors = func.sum(VisitorCountModel.visitors)
        rows = self._session.execute(
            select(VisitorCountModel.country, visitors)
            .where(VisitorCountModel.view_date.between(period.first, period.last))
            .group_by(VisitorCountModel.country)
            .order_by(visitors.desc(), VisitorCountModel.country)
            .limit(limit)
        )
        return {country: count for country, count in rows}  # noqa: C416 -- see above

    def visitors_by_device(self, period: Period) -> dict[str, int]:
        visitors = func.sum(VisitorCountModel.visitors)
        rows = self._session.execute(
            select(VisitorCountModel.device, visitors)
            .where(VisitorCountModel.view_date.between(period.first, period.last))
            .group_by(VisitorCountModel.device)
            .order_by(visitors.desc(), VisitorCountModel.device)
        )
        return {device: count for device, count in rows}  # noqa: C416 -- see above
