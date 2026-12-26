"""What counts as a visit."""

import re
from typing import Literal

type Source = Literal[
    "direct", "internal", "search", "linkedin", "facebook", "github", "social", "other"
]
type Device = Literal["phone", "tablet", "computer"]

UNKNOWN_COUNTRY = "XX"
_PAGES = frozenset({"/", "/projects", "/experience", "/skills"})
_PROJECT = re.compile(r"/projects/([a-z0-9]+(?:-[a-z0-9]+)*)")


def is_page(path: str) -> bool:
    """Whether the path is one of the site's fixed pages."""
    return path in _PAGES


def project_slug(path: str) -> str | None:
    match = _PROJECT.fullmatch(path)
    return match[1] if match else None
