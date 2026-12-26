"""Where image and document bytes live: a local folder in development, a private Blob store when deployed."""

from typing import TYPE_CHECKING

from vercel.blob import sync as blob

from portfolio_api.shared.errors import NotFoundError, UnavailableError

if TYPE_CHECKING:
    from pathlib import Path


class LocalFolderStorage:
    def __init__(self, directory: Path) -> None:
        self._directory = directory

    def _path(self, object_name: str) -> Path:
        path = (self._directory / object_name).resolve()
        if not path.is_relative_to(self._directory.resolve()):
            raise ValueError("The object name leaves the media folder.")
        return path

    def put(self, object_name: str, data: bytes, content_type: str) -> None:  # noqa: ARG002 -- the file extension carries the type
        path = self._path(object_name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def get(self, object_name: str) -> bytes:
        try:
            return self._path(object_name).read_bytes()
        except FileNotFoundError as error:
            raise NotFoundError("No such image.") from error

    def delete(self, object_name: str) -> None:
        self._path(object_name).unlink(missing_ok=True)


class BlobStorage:
    """A private Vercel Blob store.

    Credentials come from the surrounding SDK session. On Vercel that is the project's
    connected store, found through its environment. The import command opens a session
    with the token the owner enters.
    """

    def put(self, object_name: str, data: bytes, content_type: str) -> None:
        try:
            blob.put_blob(
                object_name,
                data,
                access="private",
                content_type=content_type,
                # Names come from the content, so an existing object already holds these bytes.
                allow_overwrite=True,
            )
        except (blob.BlobServiceNotAvailable, blob.BlobServiceRateLimited) as error:
            raise UnavailableError("Image storage is unavailable.") from error

    def get(self, object_name: str) -> bytes:
        try:
            return blob.get_blob(object_name, access="private").body
        except blob.BlobNotFoundError as error:
            raise NotFoundError("No such image.") from error
        except (blob.BlobServiceNotAvailable, blob.BlobServiceRateLimited) as error:
            raise UnavailableError("Image storage is unavailable.") from error

    def delete(self, object_name: str) -> None:
        try:
            blob.delete_blob(object_name)
        except blob.BlobNotFoundError:
            return
        except (blob.BlobServiceNotAvailable, blob.BlobServiceRateLimited) as error:
            raise UnavailableError("Image storage is unavailable.") from error
