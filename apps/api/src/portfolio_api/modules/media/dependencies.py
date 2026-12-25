"""Composition for the media module: binds its ports to implementations."""

from typing import TYPE_CHECKING, Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session  # noqa: TC002 -- FastAPI reads dependency annotations at runtime

from portfolio_api.modules.media.application.images import ObjectStorage  # noqa: TC001 -- FastAPI reads dependency annotations at runtime
from portfolio_api.modules.media.application.reading import MediaContent, read_media
from portfolio_api.modules.media.infrastructure.repository import SqlMediaRepository
from portfolio_api.modules.media.infrastructure.storage import BlobStorage, LocalFolderStorage
from portfolio_api.shared.database import request_session

if TYPE_CHECKING:
    from collections.abc import Callable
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
