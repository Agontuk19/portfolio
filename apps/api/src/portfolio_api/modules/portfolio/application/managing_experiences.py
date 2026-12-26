"""Use cases for the owner: writing and deleting experiences."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.modules.portfolio.application.reading import list_experiences
from portfolio_api.shared.errors import InvalidFieldError, NotFoundError

if TYPE_CHECKING:
    from datetime import date, datetime
    from uuid import UUID

    from portfolio_api.modules.portfolio.application.managing import AuditLog, Transaction
    from portfolio_api.modules.portfolio.application.reading import (
        EventRecord,
        Experience,
        ImageCatalog,
        PublishedContent,
    )


@dataclass(frozen=True)
class ExperienceDraft:
    """Everything the owner can edit. Events are in display order."""

    organization: str
    organization_url: str | None
    role: str
    employment_type: str
    location: str | None
    started_on: date
    ended_on: date | None
    description_markdown: str | None
    events: tuple[EventRecord, ...]


class ExperienceStore(Protocol):
    def exists(self, experience_id: UUID) -> bool: ...

    def add(self, content: ExperienceDraft, now: datetime) -> UUID: ...

    def save(self, experience_id: UUID, content: ExperienceDraft, now: datetime) -> None:
        """Replace the content, including every event."""
        ...

    def delete(self, experience_id: UUID) -> None: ...


@dataclass(frozen=True)
class ManageExperiences:
    store: ExperienceStore
    # Experiences have no draft state, so the owner reads what visitors read.
    content: PublishedContent
    images: ImageCatalog
    audit: AuditLog
    transaction: Transaction

    def list_all(self) -> list[Experience]:
        return list_experiences(self.content, self.images)

    def get(self, experience_id: UUID) -> Experience:
        for experience in self.list_all():
            if experience.record.id == experience_id:
                return experience
        raise NotFoundError("There is no such experience.")

    def create(self, content: ExperienceDraft, now: datetime) -> Experience:
        self._check_photos(content)
        experience_id = self.store.add(content, now)
        self.transaction.commit()
        return self.get(experience_id)

    def save(self, experience_id: UUID, content: ExperienceDraft, now: datetime) -> Experience:
        self._require(experience_id)
        self._check_photos(content)
        self.store.save(experience_id, content, now)
        self.transaction.commit()
        return self.get(experience_id)

    def delete(self, experience_id: UUID, now: datetime) -> None:
        self._require(experience_id)
        self.store.delete(experience_id)
        self.transaction.commit()
        self.audit.record("content_deleted", now, type="experience", id=str(experience_id))

    def _require(self, experience_id: UUID) -> None:
        if not self.store.exists(experience_id):
            raise NotFoundError("There is no such experience.")

    def _check_photos(self, content: ExperienceDraft) -> None:
        photos = {photo for event in content.events for photo in event.photo_ids}
        if photos and not photos <= self.images(photos).keys():
            raise InvalidFieldError("events", "There is no such photo.")
