"""Composition for the media module: binds its ports to implementations."""

from datetime import datetime  # noqa: TC003 -- FastAPI reads dependency annotations at runtime
from functools import partial
from typing import TYPE_CHECKING, Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session  # noqa: TC002 -- FastAPI reads dependency annotations at runtime

from portfolio_api.modules.media.application.images import (
    ImageInfo,
    ObjectStorage,
    store_image,
)
from portfolio_api.modules.media.application.managing import ManageMedia
from portfolio_api.modules.media.application.reading import MediaContent, read_media
from portfolio_api.modules.media.infrastructure.encoder import PillowEncoder
from portfolio_api.modules.media.infrastructure.repository import SqlMediaRepository
from portfolio_api.modules.media.infrastructure.storage import BlobStorage, LocalFolderStorage
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.database import request_session

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Mapping, Sequence
    from uuid import UUID

    from portfolio_api.shared.config import Settings


def create_storage(settings: Settings) -> ObjectStorage:
    if settings.is_deployed:
        return BlobStorage()
    return LocalFolderStorage(settings.media_directory)


def _storage(request: Request) -> ObjectStorage:
    storage: ObjectStorage = request.app.state.media_storage
    return storage


def media_reader(
    session: Annotated[Session, Depends(request_session)],
    storage: Annotated[ObjectStorage, Depends(_storage)],
) -> Callable[[UUID], MediaContent]:
    media = SqlMediaRepository(session)
    return lambda media_id: read_media(media_id, media, storage)


def image_uploader(
    session: Annotated[Session, Depends(request_session)],
    storage: Annotated[ObjectStorage, Depends(_storage)],
    now: Annotated[datetime, Depends(current_time)],
) -> Callable[[bytes, str], ImageInfo]:
    def upload(data: bytes, alt_text: str) -> ImageInfo:
        image = store_image(data, alt_text, SqlMediaRepository(session), storage, PillowEncoder())
        session.commit()
        SqlAuditLog(session).record("media_uploaded", now, id=str(image.id))
        return image

    return upload


def manage_media(
    request: Request,
    session: Annotated[Session, Depends(request_session)],
    storage: Annotated[ObjectStorage, Depends(_storage)],
) -> ManageMedia:
    # Supplied by the application, because this module does not know who uses its files.
    media_uses: Callable[[Session, Collection[UUID]], Mapping[UUID, Sequence[str]]] = (
        request.app.state.media_uses
    )
    return ManageMedia(SqlMediaRepository(session), storage, partial(media_uses, session), session)


def delete_media(
    media: Annotated[ManageMedia, Depends(manage_media)],
    session: Annotated[Session, Depends(request_session)],
    now: Annotated[datetime, Depends(current_time)],
) -> Callable[[UUID], None]:
    def run(media_id: UUID) -> None:
        media.delete(media_id)
        SqlAuditLog(session).record("media_deleted", now, id=str(media_id))

    return run
