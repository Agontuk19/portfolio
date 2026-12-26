from typing import TYPE_CHECKING
from uuid import UUID, uuid4

import pytest

from portfolio_api.modules.media.application.images import (
    EncodedImage,
    ImageInfo,
    NewImage,
    store_image,
)
from portfolio_api.modules.media.application.reading import StoredObject, read_media
from portfolio_api.shared.errors import NotFoundError

if TYPE_CHECKING:
    from collections.abc import Iterable


class FakeImages:
    def __init__(self) -> None:
        self.rows: dict[UUID, tuple[str, ImageInfo]] = {}

    def describe(self, ids: Iterable[UUID]) -> dict[UUID, ImageInfo]:
        return {i: self.rows[i][1] for i in ids if i in self.rows}

    def locate(self, media_id: UUID) -> StoredObject | None:
        row = self.rows.get(media_id)
        return None if row is None else StoredObject(row[0], "image/webp", None)

    def find_by_object_name(self, object_name: str) -> ImageInfo | None:
        return next((info for name, info in self.rows.values() if name == object_name), None)

    def add(self, image: NewImage) -> ImageInfo:
        info = ImageInfo(uuid4(), image.alt_text, image.width, image.height)
        self.rows[info.id] = (image.object_name, info)
        return info

    def set_alt_text(self, image_id: UUID, alt_text: str) -> None:
        name, info = self.rows[image_id]
        self.rows[image_id] = (name, ImageInfo(info.id, alt_text, info.width, info.height))


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def put(self, object_name: str, data: bytes, content_type: str) -> None:
        assert content_type == "image/webp"
        self.objects[object_name] = data

    def get(self, object_name: str) -> bytes:
        if object_name not in self.objects:
            raise NotFoundError("missing")
        return self.objects[object_name]

    def delete(self, object_name: str) -> None:
        self.objects.pop(object_name, None)


class FakeEncoder:
    def __init__(self) -> None:
        self.calls = 0

    def encode(self, data: bytes) -> EncodedImage:
        self.calls += 1
        return EncodedImage(b"webp:" + data, 4, 3)


def test_the_same_file_is_stored_once() -> None:
    images, storage, encoder = FakeImages(), FakeStorage(), FakeEncoder()

    first = store_image(b"pixels", "A chart", images, storage, encoder)
    second = store_image(b"pixels", "A chart", images, storage, encoder)

    assert first == second
    assert encoder.calls == 1
    assert len(storage.objects) == 1


def test_storing_again_updates_the_alternative_text() -> None:
    images, storage, encoder = FakeImages(), FakeStorage(), FakeEncoder()
    first = store_image(b"pixels", "Old text", images, storage, encoder)

    second = store_image(b"pixels", "New text", images, storage, encoder)

    assert second.id == first.id
    assert images.describe([first.id])[first.id].alt_text == "New text"


def test_stored_bytes_are_the_encoded_ones() -> None:
    images, storage = FakeImages(), FakeStorage()
    info = store_image(b"pixels", "", images, storage, FakeEncoder())

    content = read_media(info.id, images, storage)

    assert (content.data, content.content_type) == (b"webp:pixels", "image/webp")


def test_reading_an_unknown_image_is_not_found() -> None:
    with pytest.raises(NotFoundError):
        read_media(uuid4(), FakeImages(), FakeStorage())
