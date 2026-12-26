"""Column conventions shared by every table, from the database architecture."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, Uuid, func, text
from sqlalchemy.orm import mapped_column

SLUG_PATTERN = "^[a-z0-9]+(-[a-z0-9]+)*$"

type Id = Annotated[
    UUID, mapped_column(Uuid, primary_key=True, server_default=text("gen_random_uuid()"))
]
type Timestamp = Annotated[
    datetime, mapped_column(DateTime(timezone=True), server_default=func.now())
]


def not_blank(column: str) -> CheckConstraint:
    return CheckConstraint(f"btrim({column}) <> ''", name=f"{column}_not_blank")


def is_slug(column: str) -> CheckConstraint:
    return CheckConstraint(f"{column} ~ '{SLUG_PATTERN}'", name=f"{column}_is_slug")


def is_link(column: str) -> CheckConstraint:
    return CheckConstraint(f"starts_with({column}, 'https://')", name=f"{column}_is_link")


def at_least_zero(column: str) -> CheckConstraint:
    return CheckConstraint(f"{column} >= 0", name=f"{column}_at_least_zero")


def is_hash(column: str) -> CheckConstraint:
    return CheckConstraint(f"octet_length({column}) = 32", name=f"{column}_is_sha256")
