"""Use cases for the owner: the about text and the research on the home page."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import NotFoundError

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.modules.portfolio.application.managing import Transaction
    from portfolio_api.modules.portfolio.application.reading import (
        ProfileRecord,
        PublishedContent,
        ResearchWork,
    )


class ProfileStore(Protocol):
    """Changes the profile, which must exist."""

    def save_about(self, markdown: str | None, now: datetime) -> None: ...

    def save_research(self, works: tuple[ResearchWork, ...], now: datetime) -> None: ...


@dataclass(frozen=True)
class ManageProfile:
    store: ProfileStore
    # A profile has no draft state, so the owner reads what visitors read.
    content: PublishedContent
    transaction: Transaction

    def get(self) -> ProfileRecord:
        record = self.content.profile()
        if record is None:
            raise NotFoundError("The profile has not been saved yet.")
        return record

    def save_about(self, markdown: str | None, now: datetime) -> ProfileRecord:
        self.get()
        self.store.save_about(markdown, now)
        self.transaction.commit()
        return self.get()

    def save_research(self, works: tuple[ResearchWork, ...], now: datetime) -> ProfileRecord:
        self.get()
        self.store.save_research(works, now)
        self.transaction.commit()
        return self.get()
