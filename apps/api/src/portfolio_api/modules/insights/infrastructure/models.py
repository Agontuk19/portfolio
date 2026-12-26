from datetime import date

from sqlalchemy import CheckConstraint, Date, Integer, LargeBinary, String, text
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import at_least_zero, is_hash
from portfolio_api.shared.database import Base


class PageViewCountModel(Base):
    __tablename__ = "page_view_counts"
    __table_args__ = (at_least_zero("views"),)

    view_date: Mapped[date] = mapped_column(Date, primary_key=True)
    path: Mapped[str] = mapped_column(String(200), primary_key=True)
    source_type: Mapped[str] = mapped_column(String(20), primary_key=True)
    views: Mapped[int] = mapped_column(Integer, server_default=text("0"))


class VisitorCountModel(Base):
    __tablename__ = "visitor_counts"
    __table_args__ = (
        at_least_zero("visitors"),
        CheckConstraint("country ~ '^[A-Z]{2}$'", name="country_is_code"),
    )

    view_date: Mapped[date] = mapped_column(Date, primary_key=True)
    country: Mapped[str] = mapped_column(String(2), primary_key=True)
    device: Mapped[str] = mapped_column(String(10), primary_key=True)
    visitors: Mapped[int] = mapped_column(Integer, server_default=text("0"))


class DailyVisitorModel(Base):
    """Who was already counted today. Deleted once the day is over."""

    __tablename__ = "daily_visitors"
    __table_args__ = (is_hash("visitor_hash"),)

    view_date: Mapped[date] = mapped_column(Date, primary_key=True)
    visitor_hash: Mapped[bytes] = mapped_column(LargeBinary, primary_key=True)
