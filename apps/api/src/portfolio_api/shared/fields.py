"""Validation shared by every input, following the API contract's rules."""

import re
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AfterValidator, BeforeValidator, StringConstraints

from portfolio_api.shared.columns import SLUG_PATTERN

# Half of a surrogate pair is valid in JSON, but cannot be encoded, hashed or stored.
_HALF_CHARACTER = re.compile(r"[\ud800-\udfff]")
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def reject_half_characters(value: str) -> str:
    if _HALF_CHARACTER.search(value):
        raise ValueError("Must be valid text.")
    return value


def _clean(value: object) -> object:
    """Trim text and reject control characters other than tab and newline."""
    if not isinstance(value, str):
        return value
    if _CONTROL.search(value):
        raise ValueError("Control characters are not allowed.")
    return reject_half_characters(value).strip()


def _blank_as_none(value: object) -> object:
    cleaned = _clean(value)
    return None if cleaned == "" else cleaned


def _https_link(value: str) -> str:
    parts = urlsplit(value)
    if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
        raise ValueError("Must be an https address without credentials.")
    return value


def _email(value: str) -> str:
    if not _EMAIL.match(value):
        raise ValueError("Must be an email address.")
    return value


# What kind of role an experience was.
type EmploymentType = Literal[
    "full_time", "part_time", "contract", "internship", "freelance", "volunteer"
]
# Length limits go on each field with Field(max_length=...), applied after trimming.
type Text = Annotated[str, BeforeValidator(_clean), StringConstraints(min_length=1)]
# Optional input, where blank means none. A length limit belongs to the inner type, as in
# Blankable[Annotated[str, Field(max_length=60)]], because it cannot be applied to none.
type Blankable[T] = Annotated[T | None, BeforeValidator(_blank_as_none)]
type Slug = Annotated[str, BeforeValidator(_clean), StringConstraints(pattern=SLUG_PATTERN)]
type Link = Annotated[
    str, BeforeValidator(_clean), StringConstraints(max_length=2048), AfterValidator(_https_link)
]
type OptionalLink = Blankable[Link]
type Email = Annotated[
    str, BeforeValidator(_clean), StringConstraints(max_length=254), AfterValidator(_email)
]
