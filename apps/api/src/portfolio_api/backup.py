"""Exports of the content and its files: one encrypted file on the owner's own disk (ADR-0022).

Left out on purpose: what identifies people (visitors' daily hashes, attempt counters and the
audit log) and what grants access (the account and its sessions). After a loss, the owner sets
the account up again.
"""

import hashlib
import io
import json
import os
import secrets
import tarfile
import tempfile
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import IO, TYPE_CHECKING, Any, cast

import psycopg
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers import Cipher
from cryptography.hazmat.primitives.ciphers.algorithms import AES
from cryptography.hazmat.primitives.ciphers.modes import GCM
from psycopg import sql

from portfolio_api.shared.errors import AppError

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping
    from pathlib import Path

    from cryptography.hazmat.primitives.ciphers import AEADEncryptionContext

    from portfolio_api.modules.media.public import ObjectStorage

# In an order that satisfies the foreign keys.
EXPORTED_TABLES = (
    "media_assets",
    "site_profile",
    "skill_categories",
    "skills",
    "projects",
    "project_skills",
    "experiences",
    "experience_events",
    "experience_event_photos",
    "page_view_counts",
    "visitor_counts",
)
LEFT_OUT_TABLES = (
    "admin_users",
    "admin_sessions",
    "rate_limit_counters",
    "audit_events",
    "daily_visitors",
)
MIN_PASSPHRASE = 15
KEPT_EXPORTS = 4

_MAGIC = b"PORTFOLIO-EXPORT-1\n"
_SALT_BYTES, _NONCE_BYTES, _TAG_BYTES = 16, 12, 16
_HEADER_BYTES = len(_MAGIC) + _SALT_BYTES + _NONCE_BYTES
_CHUNK = 1024 * 1024
_MANIFEST = "manifest.json"


class BackupError(AppError):
    code = "backup_failed"


@dataclass(frozen=True)
class Table:
    columns: list[str]
    rows: int
    data: bytes


@dataclass(frozen=True)
class Summary:
    created_at: str
    revision: str
    rows: Mapping[str, int]
    files: int


# --- Encryption: AES-256-GCM with a key from the passphrase. The tag proves the whole file. ---


def _cipher_key(passphrase: str, salt: bytes) -> bytes:
    # The OWASP baseline for scrypt. It takes 128 MB, so the limit has to be raised.
    return hashlib.scrypt(passphrase.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=2**28, dklen=32)


class _EncryptedWriter(io.RawIOBase):
    """Encrypts what is written to it. `finish` adds the tag."""

    def __init__(self, target: IO[bytes], passphrase: str) -> None:
        super().__init__()
        salt, nonce = secrets.token_bytes(_SALT_BYTES), secrets.token_bytes(_NONCE_BYTES)
        header = _MAGIC + salt + nonce
        self._target = target
        self._encryptor: AEADEncryptionContext = Cipher(
            AES(_cipher_key(passphrase, salt)), GCM(nonce)
        ).encryptor()
        self._encryptor.authenticate_additional_data(header)
        target.write(header)

    def writable(self) -> bool:
        return True

    def write(self, data: Any, /) -> int:  # noqa: ANN401 -- any buffer, as the base class says
        plain = bytes(data)
        self._target.write(self._encryptor.update(plain))
        return len(plain)

    def finish(self) -> None:
        self._target.write(self._encryptor.finalize())
        self._target.write(self._encryptor.tag)


def _decrypt(source: IO[bytes], passphrase: str, target: IO[bytes]) -> None:
    """Write the content to `target`. Nothing in it may be used if this raises."""
    size = source.seek(0, os.SEEK_END)
    source.seek(0)
    header = source.read(_HEADER_BYTES)
    if not header.startswith(_MAGIC) or size < _HEADER_BYTES + _TAG_BYTES:
        raise BackupError("This is not an export of the portfolio.")
    salt = header[len(_MAGIC) : len(_MAGIC) + _SALT_BYTES]
    nonce = header[-_NONCE_BYTES:]
    source.seek(-_TAG_BYTES, os.SEEK_END)
    tag = source.read(_TAG_BYTES)
    source.seek(_HEADER_BYTES)
    decryptor = Cipher(AES(_cipher_key(passphrase, salt)), GCM(nonce, tag)).decryptor()
    decryptor.authenticate_additional_data(header)
    remaining = size - _HEADER_BYTES - _TAG_BYTES
    while remaining:
        chunk = source.read(min(_CHUNK, remaining))
        if not chunk:
            raise BackupError("The export is incomplete.")
        remaining -= len(chunk)
        target.write(decryptor.update(chunk))
    try:
        target.write(decryptor.finalize())
    except InvalidTag as error:
        raise BackupError("The passphrase is wrong, or the file is damaged.") from error
    target.seek(0)


# --- Reading and writing tables. COPY keeps every value exactly. ---


def _connect(address: str) -> psycopg.Connection:
    connection = psycopg.connect(address)
    # The text of a time depends on the connection's time zone.
    connection.execute("SET TimeZone = 'UTC'")
    connection.execute("SET DateStyle = 'ISO'")
    connection.commit()
    return connection


def _copy_out(connection: psycopg.Connection, name: str, columns: list[str] | None = None) -> Table:
    if columns is None:
        found = connection.execute(
            "SELECT attname FROM pg_attribute WHERE attrelid = %s::regclass"
            " AND attnum > 0 AND NOT attisdropped ORDER BY attnum",
            [name],
        )
        columns = [column for (column,) in found]
    listed = sql.SQL(", ").join(map(sql.Identifier, columns))
    query = sql.SQL("COPY {} ({}) TO STDOUT").format(sql.Identifier(name), listed)
    with connection.cursor() as cursor:
        with cursor.copy(query) as copy:
            data = b"".join(bytes(part) for part in copy)
        return Table(columns, cursor.rowcount, data)


def _read_tables(address: str) -> tuple[str, dict[str, Table], list[tuple[str, int]]]:
    """The schema's revision, every exported table and the files that belong to them."""
    with _connect(address) as connection:
        # One snapshot, so that the tables agree with each other.
        connection.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        connection.read_only = True
        revision = connection.execute("SELECT version_num FROM alembic_version").fetchone()
        if revision is None:
            raise BackupError("The database has no schema.")
        tables = {name: _copy_out(connection, name) for name in EXPORTED_TABLES}
        files = connection.execute(
            "SELECT object_name, byte_size FROM media_assets ORDER BY object_name"
        ).fetchall()
    return str(revision[0]), tables, [(str(name), int(size)) for name, size in files]


# --- The archive. ---


def _add(archive: tarfile.TarFile, name: str, data: bytes) -> None:
    entry = tarfile.TarInfo(name)
    entry.size = len(data)
    archive.addfile(entry, io.BytesIO(data))


def write_export(
    address: str, storage: ObjectStorage, passphrase: str, target: Path, now: datetime
) -> Summary:
    """Export everything to `target`, read it back, then note it in the audit log."""
    if len(passphrase) < MIN_PASSPHRASE:
        raise BackupError(f"Use a passphrase of at least {MIN_PASSPHRASE} characters.")
    revision, tables, files = _read_tables(address)
    partial = target.with_suffix(".partial")
    # Only the owner can read it, although it is encrypted.
    descriptor = os.open(partial, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as output:
            writer = _EncryptedWriter(output, passphrase)
            with tarfile.open(fileobj=writer, mode="w|") as archive:
                for name, table in tables.items():
                    _add(archive, f"tables/{name}", table.data)
                for name, size in files:
                    data = storage.get(name)
                    if len(data) != size:
                        raise BackupError(f"A stored file has the wrong size: {name}")
                    _add(archive, f"files/{name}", data)
                manifest = {
                    "created_at": now.isoformat(),
                    "revision": revision,
                    "tables": {
                        name: {"columns": table.columns, "rows": table.rows}
                        for name, table in tables.items()
                    },
                    "files": [name for name, _ in files],
                }
                _add(archive, _MANIFEST, json.dumps(manifest).encode())
            writer.finish()
            output.flush()
            os.fsync(output.fileno())
        with open_export(partial, passphrase) as export:
            summary = export.summary
        partial.replace(target)
    finally:
        partial.unlink(missing_ok=True)
    _record(address, "export_completed")
    return summary


def _record(address: str, event_type: str) -> None:
    with _connect(address) as connection:
        connection.execute("INSERT INTO audit_events (event_type) VALUES (%s)", [event_type])


class Export:
    """A decrypted export. Its entries are only ever read by name, never unpacked."""

    def __init__(self, archive: tarfile.TarFile) -> None:
        self._archive = archive
        manifest = json.loads(self._read(_MANIFEST))
        self.summary = Summary(
            created_at=manifest["created_at"],
            revision=manifest["revision"],
            rows={name: table["rows"] for name, table in manifest["tables"].items()},
            files=len(manifest["files"]),
        )
        self.files: list[str] = manifest["files"]
        self._columns = {name: table["columns"] for name, table in manifest["tables"].items()}

    def _read(self, name: str) -> bytes:
        entry = self._archive.extractfile(name)
        if entry is None:
            raise BackupError("The export is incomplete.")
        return entry.read()

    def table(self, name: str) -> Table:
        return Table(self._columns[name], self.summary.rows[name], self._read(f"tables/{name}"))

    def file(self, name: str) -> bytes:
        return self._read(f"files/{name}")


@contextmanager
def open_export(path: Path, passphrase: str) -> Iterator[Export]:
    # The temporary file has no name, so nothing readable stays behind.
    with path.open("rb") as source, tempfile.TemporaryFile() as plain:
        _decrypt(source, passphrase, cast("IO[bytes]", plain))
        with tarfile.open(fileobj=plain, mode="r:") as archive:
            yield Export(archive)


def restore_export(address: str, storage: ObjectStorage, export: Export) -> None:
    """Fill an empty, migrated database and the file storage. All of the rows, or none."""
    with _connect(address) as connection:
        for name in EXPORTED_TABLES:
            query = sql.SQL("SELECT EXISTS (SELECT FROM {})").format(sql.Identifier(name))
            if connection.execute(query).fetchone() != (False,):
                raise BackupError(f"The database is not empty: {name} has rows.")
        for name in EXPORTED_TABLES:
            if name not in export.summary.rows:
                # Added to the schema after this export was made.
                continue
            table = export.table(name)
            query = sql.SQL("COPY {} ({}) FROM STDIN").format(
                sql.Identifier(name), sql.SQL(", ").join(map(sql.Identifier, table.columns))
            )
            with connection.cursor().copy(query) as copy:
                copy.write(table.data)
            if _copy_out(connection, name, table.columns) != table:
                raise BackupError(f"The restored table differs from the export: {name}")
        types = connection.execute("SELECT object_name, content_type, byte_size FROM media_assets")
        described = {name: (content_type, size) for name, content_type, size in types}
        if described.keys() != set(export.files):
            raise BackupError("The export does not hold every stored file.")
        for name in export.files:
            content_type, size = described[name]
            data = export.file(name)
            if len(data) != size:
                raise BackupError(f"A stored file has the wrong size: {name}")
            storage.put(name, data, content_type)
        connection.execute("INSERT INTO audit_events (event_type) VALUES ('export_restored')")


def export_name(now: datetime, *, production: bool) -> str:
    kind = "" if production else "local-"
    return f"portfolio-{kind}{now.astimezone(UTC):%Y%m%d-%H%M%S}.export"


def remove_old_exports(directory: Path) -> list[Path]:
    """Keep the newest production exports. Their names sort by time."""
    pattern = f"portfolio-{'[0-9]' * 8}-{'[0-9]' * 6}.export"
    old = sorted(directory.glob(pattern), reverse=True)[KEPT_EXPORTS:]
    for path in old:
        path.unlink()
    return old
