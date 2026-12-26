"""Vocabulary for rate limits. Each module decides its own. Must stay free of frameworks."""

from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from datetime import timedelta


@dataclass(frozen=True)
class Limit:
    """At most `maximum` attempts in each fixed window."""

    scope: str
    maximum: int
    window: timedelta


@dataclass(frozen=True)
class Attempt:
    number: int
    # Seconds until the window ends.
    retry_after: int
