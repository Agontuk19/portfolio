from typing import TYPE_CHECKING

from sqlalchemy import func, select, update

from portfolio_api.modules.media.application.documents import PDF, NewDocument, StoredDocument
from portfolio_api.modules.media.application.images import WEBP, ImageInfo, NewImage
from portfolio_api.modules.media.application.reading import StoredObject
from portfolio_api.modules.media.infrastructure.models import MediaAssetModel

if TYPE_CHECKING:
    from collections.abc import Iterable
    from uuid import UUID

    from sqlalchemy.orm import Session


def _info(row: MediaAssetModel) -> ImageInfo:
    if row.width is None or row.height is None:
        raise ValueError("Not an image.")
    return ImageInfo(row.id, row.alt_text, row.width, row.height)


def _document(row: MediaAssetModel) -> StoredDocument:
    if row.file_name is None:
        raise ValueError("Not a document.")
    return StoredDocument(row.id, row.file_name)


class SqlMediaRepository:
    """Images and documents share one table. The constraints keep their columns apart."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def describe(self, ids: Iterable[UUID]) -> dict[UUID, ImageInfo]:
        wanted = set(ids)
        if not wanted:
            return {}
        rows = self._session.scalars(
            select(MediaAssetModel).where(
                MediaAssetModel.id.in_(wanted), MediaAssetModel.content_type == WEBP
            )
        )
        return {row.id: _info(row) for row in rows}

    def locate(self, media_id: UUID) -> StoredObject | None:
        row = self._session.execute(
            select(
                MediaAssetModel.object_name,
                MediaAssetModel.content_type,
                MediaAssetModel.file_name,
            ).where(MediaAssetModel.id == media_id)
        ).one_or_none()
        return None if row is None else StoredObject(*row)

    def find_by_object_name(self, object_name: str) -> ImageInfo | None:
        row = self._session.scalar(
            select(MediaAssetModel).where(
                MediaAssetModel.object_name == object_name, MediaAssetModel.content_type == WEBP
            )
        )
        return None if row is None else _info(row)

    def add(self, image: NewImage) -> ImageInfo:
        row = MediaAssetModel(
            object_name=image.object_name,
            alt_text=image.alt_text,
            content_type=WEBP,
            byte_size=image.byte_size,
            width=image.width,
            height=image.height,
        )
        self._session.add(row)
        self._session.flush()
        return _info(row)

    def set_alt_text(self, image_id: UUID, alt_text: str) -> None:
        self._session.execute(
            update(MediaAssetModel)
            .where(MediaAssetModel.id == image_id)
            .values(alt_text=alt_text, updated_at=func.now())
        )

    def find_document(self, object_name: str) -> StoredDocument | None:
        row = self._session.scalar(
            select(MediaAssetModel).where(
                MediaAssetModel.object_name == object_name, MediaAssetModel.content_type == PDF
            )
        )
        return None if row is None else _document(row)

    def add_document(self, document: NewDocument) -> StoredDocument:
        row = MediaAssetModel(
            object_name=document.object_name,
            alt_text="",
            content_type=PDF,
            byte_size=document.byte_size,
            file_name=document.file_name,
        )
        self._session.add(row)
        self._session.flush()
        return _document(row)

    def set_file_name(self, document_id: UUID, file_name: str) -> None:
        self._session.execute(
            update(MediaAssetModel)
            .where(MediaAssetModel.id == document_id)
            .values(file_name=file_name, updated_at=func.now())
        )
