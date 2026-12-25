"""Use cases for documents. The only one is the owner's resume, as a PDF.

The file comes from the owner's own import, never from visitors. It is stored as given:
the owner controls its content, including any metadata the PDF carries.
"""

import hashlib
import re
from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from portfolio_api.shared.errors import AppError

if TYPE_CHECKING:
    from uuid import UUID

    from portfolio_api.modules.media.application.images import ObjectStorage

PDF = "application/pdf"
MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
# Becomes part of a response header, so only plain, safe characters are allowed.
FILE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,115}\.pdf$")


class InvalidDocumentError(AppError):
    code = "unsupported_media_type"


@dataclass(frozen=True)
class StoredDocument:
    id: UUID
    file_name: str


@dataclass(frozen=True)
class NewDocument:
    object_name: str
    file_name: str
    byte_size: int


class DocumentRepository(Protocol):
    def find_document(self, object_name: str) -> StoredDocument | None: ...
    def add_document(self, document: NewDocument) -> StoredDocument: ...
    def set_file_name(self, document_id: UUID, file_name: str) -> None: ...


def check_pdf(data: bytes) -> None:
    """Accept only what looks like a whole PDF: its signature at the start, its end marker last."""
    if len(data) > MAX_DOCUMENT_BYTES:
        raise InvalidDocumentError("The document is larger than 5 MB.")
    if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-1024:]:
        raise InvalidDocumentError("The file is not a complete PDF.")


def store_document(
    source: bytes, file_name: str, documents: DocumentRepository, storage: ObjectStorage
) -> StoredDocument:
    """Store a PDF unless it is already stored. The caller commits."""
    if not FILE_NAME.match(file_name):
        raise InvalidDocumentError(
            "The file name may use only letters, digits, dots, hyphens and underscores, "
            "and must end in .pdf."
        )
    check_pdf(source)
    name = f"documents/{hashlib.sha256(source).hexdigest()[:32]}.pdf"
    existing = documents.find_document(name)
    if existing is not None:
        if existing.file_name != file_name:
            documents.set_file_name(existing.id, file_name)
        return StoredDocument(existing.id, file_name)
    storage.put(name, source, PDF)
    return documents.add_document(NewDocument(name, file_name, len(source)))
