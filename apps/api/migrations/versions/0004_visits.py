"""Totals of page views and visitors, and who was already counted today."""

from collections.abc import Sequence
from datetime import date

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _day() -> sa.Column[date]:
    return sa.Column("view_date", sa.Date(), nullable=False)


def upgrade() -> None:
    op.create_table(
        "page_view_counts",
        _day(),
        sa.Column("path", sa.String(length=200), nullable=False),
        sa.Column("source_type", sa.String(length=20), nullable=False),
        sa.Column("views", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint("views >= 0", name=op.f("ck_page_view_counts_views_at_least_zero")),
        sa.PrimaryKeyConstraint(
            "view_date", "path", "source_type", name=op.f("pk_page_view_counts")
        ),
    )
    op.create_table(
        "visitor_counts",
        _day(),
        sa.Column("country", sa.String(length=2), nullable=False),
        sa.Column("device", sa.String(length=10), nullable=False),
        sa.Column("visitors", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint("visitors >= 0", name=op.f("ck_visitor_counts_visitors_at_least_zero")),
        sa.CheckConstraint(
            "country ~ '^[A-Z]{2}$'", name=op.f("ck_visitor_counts_country_is_code")
        ),
        sa.PrimaryKeyConstraint("view_date", "country", "device", name=op.f("pk_visitor_counts")),
    )
    op.create_table(
        "daily_visitors",
        _day(),
        sa.Column("visitor_hash", sa.LargeBinary(), nullable=False),
        sa.CheckConstraint(
            "octet_length(visitor_hash) = 32",
            name=op.f("ck_daily_visitors_visitor_hash_is_sha256"),
        ),
        sa.PrimaryKeyConstraint("view_date", "visitor_hash", name=op.f("pk_daily_visitors")),
    )


def downgrade() -> None:
    for table in ("daily_visitors", "visitor_counts", "page_view_counts"):
        op.drop_table(table)
