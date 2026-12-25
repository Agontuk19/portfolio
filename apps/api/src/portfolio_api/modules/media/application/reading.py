"""Reading any stored file back, with what a response needs to describe it."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import NotFoundError

if TYPE_CHECKING:
    from uuid import UUID

    from portfolio_api.modules.media.application.images import ObjectStorage


@dataclass(frozen=True)
class StoredObject:
    object_name: str
    content_type: str
    # Documents only: the name a browser offers when saving the file.
    file_name: str | None


@dataclass(frozen=True)
class MediaContent:
    data: bytes
    content_type: str
    file_name: str | None


class MediaLocator(Protocol):
    def locate(self, media_id: UUID) -> StoredObject | None: ...


def read_media(media_id: UUID, media: MediaLocator, storage: ObjectStorage) -> MediaContent:
    found = media.locate(media_id)
    if found is None:
        raise NotFoundError("No such file.")
    return MediaContent(storage.get(found.object_name), found.content_type, found.file_name)
