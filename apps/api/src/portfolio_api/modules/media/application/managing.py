"""The owner's view of every stored file: listing, describing and deleting them."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import ConflictError, NotFoundError

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Mapping, Sequence
    from datetime import datetime
    from uuid import UUID

    from portfolio_api.modules.media.application.images import ObjectStorage

    # Says where files are used, by ID. Files that nothing uses are left out.
    type FindUses = Callable[[Collection[UUID]], Mapping[UUID, Sequence[str]]]


class MediaInUseError(ConflictError):
    code = "in_use"

    def __init__(self) -> None:
        super().__init__("The file is still used, so it cannot be deleted.")


@dataclass(frozen=True)
class MediaAsset:
    id: UUID
    object_name: str
    alt_text: str
    content_type: str
    byte_size: int
    # Images only.
    width: int | None
    height: int | None
    # Documents only.
    file_name: str | None
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True)
class MediaPage:
    items: Sequence[MediaAsset]
    uses: Mapping[UUID, Sequence[str]]
    total: int


class MediaLibrary(Protocol):
    def newest(self, offset: int, limit: int) -> list[MediaAsset]: ...

    def total(self) -> int: ...

    def find(self, media_id: UUID) -> MediaAsset | None: ...

    def set_alt_text(self, image_id: UUID, alt_text: str) -> None: ...

    def delete(self, media_id: UUID) -> None:
        """Raise MediaInUseError if content refers to the file."""
        ...


class Transaction(Protocol):
    def commit(self) -> None: ...


@dataclass(frozen=True)
class ManageMedia:
    library: MediaLibrary
    storage: ObjectStorage
    find_uses: FindUses
    transaction: Transaction

    def list_page(self, page: int, page_size: int) -> MediaPage:
        items = self.library.newest((page - 1) * page_size, page_size)
        uses = self.find_uses([item.id for item in items])
        return MediaPage(items, uses, self.library.total())

    def describe(self, media_id: UUID, alt_text: str) -> tuple[MediaAsset, Sequence[str]]:
        """Change an image's alternative text. Documents have none."""
        if self._get(media_id).width is None:
            raise NotFoundError("No such image.")
        self.library.set_alt_text(media_id, alt_text)
        self.transaction.commit()
        return self._get(media_id), self.find_uses([media_id]).get(media_id, ())

    def delete(self, media_id: UUID) -> None:
        """Delete an unused file for good.

        The row goes first, which also proves that nothing refers to it. If the storage then
        fails, nothing is committed and the owner can try again.
        """
        asset = self._get(media_id)
        if self.find_uses([media_id]):
            raise MediaInUseError
        self.library.delete(media_id)
        self.storage.delete(asset.object_name)
        self.transaction.commit()

    def _get(self, media_id: UUID) -> MediaAsset:
        found = self.library.find(media_id)
        if found is None:
            raise NotFoundError("No such file.")
        return found
