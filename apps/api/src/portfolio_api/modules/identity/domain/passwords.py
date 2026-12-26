"""Which passwords are acceptable. Length matters, composition does not."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable

MIN_LENGTH = 15
MAX_LENGTH = 128


def _plain(text: str) -> str:
    return "".join(text.split()).casefold()


def password_problem(password: str, guessable: Iterable[str]) -> str | None:
    """Say why a new password is unacceptable, or None if it is fine.

    `guessable` holds what anyone would try first: the email address and the site's name.
    """
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        return f"Use between {MIN_LENGTH} and {MAX_LENGTH} characters."
    if _plain(password) in {_plain(text) for text in guessable}:
        return "Do not use the email address or the name of the site as the password."
    return None
