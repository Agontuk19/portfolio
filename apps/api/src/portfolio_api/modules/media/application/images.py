"""Use cases for images: verifying them, re-encoding them and storing each one once."""

import hashlib
from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import PayloadTooLargeError, UnsupportedMediaError

if TYPE_CHECKING:
    from collections.abc import Iterable
    from uuid import UUID

WEBP = "image/webp"


MAX_BYTES = 4 * 1024 * 1024


class InvalidImageError(UnsupportedMediaError):
    """The file is not an accepted image."""


class ImageTooLargeError(PayloadTooLargeError):
    def __init__(self) -> None:
        super().__init__("The image is larger than 4 MB.")


@dataclass(frozen=True)
class ImageInfo:
    id: UUID
    alt_text: str
    width: int
    height: int


@dataclass(frozen=True)
class EncodedImage:
    data: bytes
    width: int
    height: int


@dataclass(frozen=True)
class NewImage:
    object_name: str
    alt_text: str
    byte_size: int
    width: int
    height: int


class ImageRepository(Protocol):
    def describe(self, ids: Iterable[UUID]) -> dict[UUID, ImageInfo]:
        """Images only: a document's ID is not an image."""
        ...

    def find_by_object_name(self, object_name: str) -> ImageInfo | None: ...
    def add(self, image: NewImage) -> ImageInfo: ...
    def set_alt_text(self, image_id: UUID, alt_text: str) -> None: ...


class ObjectStorage(Protocol):
    def put(self, object_name: str, data: bytes, content_type: str) -> None: ...

    def get(self, object_name: str) -> bytes:
        """Raise NotFoundError if nothing is stored under the name."""
        ...

    def delete(self, object_name: str) -> None:
        """Deleting what is not there succeeds, so that it can be tried again."""
        ...


class ImageEncoder(Protocol):
    def encode(self, data: bytes) -> EncodedImage:
        """Verify an uploaded image and re-encode it as WebP without metadata.

        Raise InvalidImageError if it is not an accepted image, or ImageTooLargeError.
        """
        ...


def object_name_for(source: bytes) -> str:
    """The same file always gets the same name, so importing it twice stores it once."""
    return f"images/{hashlib.sha256(source).hexdigest()[:32]}.webp"


def store_image(
    source: bytes,
    alt_text: str,
    images: ImageRepository,
    storage: ObjectStorage,
    encoder: ImageEncoder,
) -> ImageInfo:
    """Store an image unless it is already stored, and return its description.

    The caller commits. The object is written before the row, so a failure leaves at most
    an unreferenced object, never a row without its image.
    """
    name = object_name_for(source)
    existing = images.find_by_object_name(name)
    if existing is not None:
        if existing.alt_text != alt_text:
            images.set_alt_text(existing.id, alt_text)
        return ImageInfo(existing.id, alt_text, existing.width, existing.height)

    encoded = encoder.encode(source)
    storage.put(name, encoded.data, WEBP)
    return images.add(NewImage(name, alt_text, len(encoded.data), encoded.width, encoded.height))
