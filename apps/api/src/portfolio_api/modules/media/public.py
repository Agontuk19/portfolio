"""The media module's interface. Other modules import only this file."""

from typing import TYPE_CHECKING

from sqlalchemy import func, select

from portfolio_api.modules.media.application.documents import (
    InvalidDocumentError,
    StoredDocument,
    store_document,
)
from portfolio_api.modules.media.application.images import (
    ImageInfo,
    InvalidImageError,
    ObjectStorage,
    store_image,
)
from portfolio_api.modules.media.dependencies import create_storage
from portfolio_api.modules.media.infrastructure.encoder import PillowEncoder
from portfolio_api.modules.media.infrastructure.models import MediaAssetModel
from portfolio_api.modules.media.infrastructure.repository import SqlMediaRepository

if TYPE_CHECKING:
    from collections.abc import Iterable
    from uuid import UUID

    from sqlalchemy.orm import Session

__all__ = [
    "ImageInfo",
    "InvalidDocumentError",
    "InvalidImageError",
    "MediaStore",
    "ObjectStorage",
    "StoredDocument",
    "create_storage",
    "describe_images",
    "stored_bytes",
]


def describe_images(session: Session, ids: Iterable[UUID]) -> dict[UUID, ImageInfo]:
    """Alternative text and size of each image, for the given IDs that exist."""
    return SqlMediaRepository(session).describe(ids)


def stored_bytes(session: Session) -> int:
    """The size of every stored file together."""
    return session.scalars(select(func.coalesce(func.sum(MediaAssetModel.byte_size), 0))).one()


class MediaStore:
    """Stores images and documents within the caller's transaction. The caller commits."""

    def __init__(self, session: Session, storage: ObjectStorage) -> None:
        self._media = SqlMediaRepository(session)
        self._storage = storage
        self._encoder = PillowEncoder()

    def store(self, source: bytes, alt_text: str) -> ImageInfo:
        return store_image(source, alt_text, self._media, self._storage, self._encoder)

    def store_document(self, source: bytes, file_name: str) -> StoredDocument:
        return store_document(source, file_name, self._media, self._storage)
