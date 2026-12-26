from typing import TYPE_CHECKING

import pytest
from vercel.blob import sync as blob

from portfolio_api.modules.media.infrastructure.storage import BlobStorage, LocalFolderStorage
from portfolio_api.shared.errors import NotFoundError, UnavailableError

if TYPE_CHECKING:
    from pathlib import Path


def test_local_storage_returns_what_was_put(tmp_path: Path) -> None:
    folder = LocalFolderStorage(tmp_path)

    folder.put("images/a.webp", b"bytes", "image/webp")

    assert folder.get("images/a.webp") == b"bytes"


def test_local_storage_reports_a_missing_object(tmp_path: Path) -> None:
    with pytest.raises(NotFoundError):
        LocalFolderStorage(tmp_path).get("images/missing.webp")


def test_local_storage_never_leaves_its_folder(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="leaves the media folder"):
        LocalFolderStorage(tmp_path / "media").put("../escape.webp", b"x", "image/webp")


def _raise(error: Exception) -> object:
    def fail(*_args: object, **_kwargs: object) -> object:
        raise error

    return fail


def test_blob_storage_reports_a_missing_object(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(blob, "get_blob", _raise(blob.BlobNotFoundError()))

    with pytest.raises(NotFoundError):
        BlobStorage().get("images/a.webp")


@pytest.mark.parametrize("error", [blob.BlobServiceNotAvailable(), blob.BlobServiceRateLimited(5)])
def test_blob_storage_outages_are_reported_as_unavailable(
    monkeypatch: pytest.MonkeyPatch, error: Exception
) -> None:
    monkeypatch.setattr(blob, "get_blob", _raise(error))
    monkeypatch.setattr(blob, "put_blob", _raise(error))

    with pytest.raises(UnavailableError):
        BlobStorage().get("images/a.webp")
    with pytest.raises(UnavailableError):
        BlobStorage().put("images/a.webp", b"x", "image/webp")


def test_blob_objects_are_private(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict[str, object]] = []
    monkeypatch.setattr(blob, "put_blob", lambda *_a, **kw: calls.append(kw))

    BlobStorage().put("images/a.webp", b"x", "image/webp")

    assert calls[0]["access"] == "private"
