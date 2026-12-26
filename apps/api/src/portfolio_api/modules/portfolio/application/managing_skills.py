"""Use cases for the owner: arranging the skills.

The dashboard edits all of them on one board and saves it whole, so that moving, renaming and
removing several skills either happens completely or not at all.
"""

import re
import unicodedata
from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import ConflictError, InvalidFieldError

if TYPE_CHECKING:
    from collections.abc import Mapping
    from datetime import datetime
    from uuid import UUID

    from portfolio_api.modules.portfolio.application.managing import AuditLog, Transaction

_SLUG_LENGTH = 80


class SkillInUseError(ConflictError):
    code = "in_use"

    def __init__(self, name: str) -> None:
        super().__init__(f"{name} is used by a project, so it cannot be removed.")


@dataclass(frozen=True)
class SkillDraft:
    # Empty for a new skill.
    id: UUID | None
    name: str


@dataclass(frozen=True)
class SkillGroupDraft:
    # Empty for a new group.
    id: UUID | None
    name: str
    skills: tuple[SkillDraft, ...]


@dataclass(frozen=True)
class BoardDraft:
    """The whole arrangement, in display order."""

    groups: tuple[SkillGroupDraft, ...]
    # Skills that projects can name but the skills section leaves out.
    unlisted: tuple[SkillDraft, ...]

    @property
    def skills(self) -> tuple[SkillDraft, ...]:
        return (*(skill for group in self.groups for skill in group.skills), *self.unlisted)


@dataclass(frozen=True)
class ManagedSkill:
    id: UUID
    slug: str
    name: str
    # How many projects name it, drafts included.
    projects: int


@dataclass(frozen=True)
class ManagedSkillGroup:
    id: UUID
    name: str
    skills: tuple[ManagedSkill, ...]


@dataclass(frozen=True)
class SkillBoard:
    groups: tuple[ManagedSkillGroup, ...]
    unlisted: tuple[ManagedSkill, ...]

    @property
    def skills(self) -> tuple[ManagedSkill, ...]:
        return (*(skill for group in self.groups for skill in group.skills), *self.unlisted)


class SkillStore(Protocol):
    def board(self) -> SkillBoard: ...

    def save(self, draft: BoardDraft, new_slugs: Mapping[str, str], now: datetime) -> None:
        """Make the board match the draft, removing what it leaves out.

        `new_slugs` gives the slug of each new skill by its name.
        """
        ...


def slug_for(name: str, taken: set[str]) -> str:
    """An address made from the name, numbered if another skill already has it."""
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-") or "skill"
    slug, number = base[:_SLUG_LENGTH].strip("-"), 2
    while slug in taken:
        suffix = f"-{number}"
        slug = base[: _SLUG_LENGTH - len(suffix)].strip("-") + suffix
        number += 1
    return slug


@dataclass(frozen=True)
class ManageSkills:
    store: SkillStore
    audit: AuditLog
    transaction: Transaction

    def board(self) -> SkillBoard:
        return self.store.board()

    def save(self, draft: BoardDraft, now: datetime) -> SkillBoard:
        current = self.store.board()
        known = {skill.id: skill for skill in current.skills}
        kept = {skill.id for skill in draft.skills if skill.id is not None}
        groups = {group.id for group in draft.groups if group.id is not None}
        if not kept <= known.keys() or not groups <= {group.id for group in current.groups}:
            raise InvalidFieldError("groups", "The skills have changed since. Reload the page.")
        removed = [skill for skill in current.skills if skill.id not in kept]
        for skill in removed:
            if skill.projects > 0:
                raise SkillInUseError(skill.name)
        # Existing slugs stay, since links to a skill's projects contain them.
        taken = {skill.slug for skill in current.skills}
        new_slugs: dict[str, str] = {}
        for new in draft.skills:
            if new.id is None:
                new_slugs[new.name] = slug_for(new.name, taken)
                taken.add(new_slugs[new.name])
        self.store.save(draft, new_slugs, now)
        self.transaction.commit()
        for skill in removed:
            self.audit.record("content_deleted", now, type="skill", id=str(skill.id))
        return self.store.board()
