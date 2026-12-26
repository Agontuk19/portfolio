"""The administrator, sessions, rate limit counters and audit events."""

from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _id() -> sa.Column[UUID]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False)


def _moment(name: str) -> sa.Column[datetime]:
    return sa.Column(
        name, sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
    )


def upgrade() -> None:
    op.create_table(
        "admin_users",
        _id(),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        _moment("password_changed_at"),
        sa.Column("last_totp_step", sa.BigInteger(), nullable=True),
        sa.Column(
            "totp_failure_count", sa.SmallInteger(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column("totp_last_failed_at", sa.DateTime(timezone=True), nullable=True),
        _moment("created_at"),
        _moment("updated_at"),
        sa.CheckConstraint("email = lower(email)", name=op.f("ck_admin_users_email_is_lower_case")),
        sa.CheckConstraint(
            "last_totp_step >= 0", name=op.f("ck_admin_users_last_totp_step_at_least_zero")
        ),
        sa.CheckConstraint(
            "totp_failure_count >= 0", name=op.f("ck_admin_users_totp_failure_count_at_least_zero")
        ),
        sa.CheckConstraint(
            "totp_failure_count = 0 OR totp_last_failed_at IS NOT NULL",
            name=op.f("ck_admin_users_totp_failure_has_time"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_admin_users")),
        sa.UniqueConstraint("email", name=op.f("uq_admin_users_email")),
    )
    op.create_index(
        "uq_admin_users_single_row", "admin_users", [sa.literal_column("(true)")], unique=True
    )
    op.create_table(
        "admin_sessions",
        _id(),
        sa.Column("admin_user_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.LargeBinary(), nullable=False),
        _moment("last_seen_at"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        _moment("created_at"),
        sa.CheckConstraint(
            "octet_length(token_hash) = 32", name=op.f("ck_admin_sessions_token_hash_is_sha256")
        ),
        sa.CheckConstraint(
            "expires_at > created_at", name=op.f("ck_admin_sessions_expires_at_after_created_at")
        ),
        sa.ForeignKeyConstraint(
            ["admin_user_id"],
            ["admin_users.id"],
            name=op.f("fk_admin_sessions_admin_user_id_admin_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_admin_sessions")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_admin_sessions_token_hash")),
    )
    op.create_index(op.f("ix_admin_sessions_admin_user_id"), "admin_sessions", ["admin_user_id"])
    op.create_table(
        "rate_limit_counters",
        sa.Column("scope", sa.String(length=40), nullable=False),
        sa.Column("subject_hash", sa.LargeBinary(), nullable=False),
        sa.Column("window_started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint(
            "octet_length(subject_hash) = 32",
            name=op.f("ck_rate_limit_counters_subject_hash_is_sha256"),
        ),
        sa.CheckConstraint(
            "attempts >= 0", name=op.f("ck_rate_limit_counters_attempts_at_least_zero")
        ),
        sa.PrimaryKeyConstraint(
            "scope", "subject_hash", "window_started_at", name=op.f("pk_rate_limit_counters")
        ),
    )
    op.create_index(
        "ix_rate_limit_counters_window_started_at", "rate_limit_counters", ["window_started_at"]
    )
    op.create_table(
        "audit_events",
        _id(),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("subject_hash", sa.LargeBinary(), nullable=True),
        sa.Column(
            "details",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        _moment("created_at"),
        sa.CheckConstraint(
            "octet_length(subject_hash) = 32", name=op.f("ck_audit_events_subject_hash_is_sha256")
        ),
        sa.CheckConstraint(
            "jsonb_typeof(details) = 'object'", name=op.f("ck_audit_events_details_is_object")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_audit_events")),
    )
    op.create_index("ix_audit_events_created_at", "audit_events", ["created_at"])


def downgrade() -> None:
    for table in ("audit_events", "rate_limit_counters", "admin_sessions", "admin_users"):
        op.drop_table(table)
