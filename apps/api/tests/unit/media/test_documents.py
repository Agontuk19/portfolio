from uuid import UUID, uuid4

import pytest

from portfolio_api.modules.media.application.documents import (
    MAX_DOCUMENT_BYTES,
    InvalidDocumentError,
    NewDocument,
    StoredDocument,
    check_pdf,
    store_document,
)

PDF = b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n"


class FakeDocuments:
    def __init__(self) -> None:
        self.rows: dict[UUID, tuple[str, str]] = {}

    def find_document(self, object_name: str) -> StoredDocument | None:
        return next(
            (
                StoredDocument(i, file)
                for i, (name, file) in self.rows.items()
                if name == object_name
            ),
            None,
        )

    def add_document(self, document: NewDocument) -> StoredDocument:
        stored = StoredDocument(uuid4(), document.file_name)
        self.rows[stored.id] = (document.object_name, document.file_name)
        return stored

    def set_file_name(self, document_id: UUID, file_name: str) -> None:
        self.rows[document_id] = (self.rows[document_id][0], file_name)


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str]] = {}

    def put(self, object_name: str, data: bytes, content_type: str) -> None:
        self.objects[object_name] = (data, content_type)

    def get(self, object_name: str) -> bytes:
        return self.objects[object_name][0]

    def delete(self, object_name: str) -> None:
        self.objects.pop(object_name, None)


def test_a_pdf_is_stored_unchanged_as_a_pdf() -> None:
    documents, storage = FakeDocuments(), FakeStorage()

    stored = store_document(PDF, "Sam_Example_CV.pdf", documents, storage)

    [(name, (data, content_type))] = storage.objects.items()
    assert name.startswith("documents/")
    assert name.endswith(".pdf")
    assert (data, content_type) == (PDF, "application/pdf")
    assert stored.file_name == "Sam_Example_CV.pdf"


def test_the_same_pdf_is_stored_once_and_renamed_in_place() -> None:
    documents, storage = FakeDocuments(), FakeStorage()
    first = store_document(PDF, "old.pdf", documents, storage)

    second = store_document(PDF, "new.pdf", documents, storage)

    assert second == StoredDocument(first.id, "new.pdf")
    assert len(storage.objects) == 1
    assert documents.rows[first.id][1] == "new.pdf"


@pytest.mark.parametrize(
    "data",
    [
        b"<html>%PDF-</html>",
        b"%PDF-1.7 but cut off before the end",
        b"\x89PNG\r\n\x1a\n%%EOF",
        b"%PDF-1.7\n%%EOF\n" + b"x" * 2000,
    ],
    ids=["html", "truncated", "png", "end-marker-not-at-the-end"],
)
def test_anything_but_a_whole_pdf_is_refused(data: bytes) -> None:
    with pytest.raises(InvalidDocumentError):
        check_pdf(data)


def test_a_pdf_over_5_mb_is_refused() -> None:
    with pytest.raises(InvalidDocumentError, match="5 MB"):
        check_pdf(b"%PDF-" + b"0" * MAX_DOCUMENT_BYTES + b"%%EOF")


@pytest.mark.parametrize(
    "file_name",
    ['cv".pdf', "cv.pdf\r\nX-Header: 1", "../cv.pdf", "cv.PDF.exe", ".pdf", "résumé.pdf"],
)
def test_file_names_that_could_break_a_header_are_refused(file_name: str) -> None:
    with pytest.raises(InvalidDocumentError, match="file name"):
        store_document(PDF, file_name, FakeDocuments(), FakeStorage())
