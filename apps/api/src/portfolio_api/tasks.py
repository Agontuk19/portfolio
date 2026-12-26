"""Commands the owner runs on their own machine. They never print or store a secret."""

import argparse
import secrets
import subprocess
import sys
from contextlib import nullcontext
from getpass import getpass
from pathlib import Path
from typing import TYPE_CHECKING

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from pydantic import PostgresDsn, ValidationError
from sqlalchemy.exc import SQLAlchemyError
from vercel.api import session as blob_session
from vercel.blob import sync as blob

from portfolio_api.modules.media.public import (
    InvalidDocumentError,
    InvalidImageError,
    MediaStore,
    create_storage,
)
from portfolio_api.modules.portfolio.application.importing import (
    DocumentSource,
    ImageSource,
    ImportResult,
    import_content,
)
from portfolio_api.modules.portfolio.infrastructure.writer import SqlContentWriter
from portfolio_api.modules.portfolio.presentation.content_file import ContentFile
from portfolio_api.shared.config import Settings, load_settings
from portfolio_api.shared.database import (
    VERIFIED_TLS,
    create_database_engine,
    create_session_factory,
)
from portfolio_api.shared.errors import AppError

if TYPE_CHECKING:
    from collections.abc import Mapping
    from contextlib import AbstractContextManager
    from uuid import UUID

MIGRATION_ROLE = "portfolio_migrate"
API_ROLE = "portfolio_api"
CLIPBOARD_COMMAND = Path("/usr/bin/pbcopy")
_LOCAL_HOSTS = {"localhost", "127.0.0.1"}


def create_database_roles(admin_url: str) -> dict[str, str]:
    """Create both database roles, or replace their passwords, and return their passwords."""
    options = _connection_options(admin_url)
    passwords = {role: secrets.token_urlsafe(32) for role in (MIGRATION_ROLE, API_ROLE)}

    with psycopg.connect(make_conninfo(**options)) as connection:
        for role, password in passwords.items():
            exists = connection.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", [role])
            verb = sql.SQL("ALTER" if exists.fetchone() else "CREATE")
            connection.execute(
                sql.SQL("{} ROLE {} LOGIN PASSWORD {}").format(
                    verb, sql.Identifier(role), sql.Literal(password)
                )
            )
        connection.execute(
            sql.SQL("GRANT USAGE, CREATE ON SCHEMA public TO {}").format(
                sql.Identifier(MIGRATION_ROLE)
            )
        )
        connection.execute(
            sql.SQL("GRANT USAGE ON SCHEMA public TO {}").format(sql.Identifier(API_ROLE))
        )

    # Only the role that will create the tables can set the default rights on them.
    migration_login = options | {"user": MIGRATION_ROLE, "password": passwords[MIGRATION_ROLE]}
    with psycopg.connect(make_conninfo(**migration_login)) as connection:
        connection.execute(
            sql.SQL(
                "ALTER DEFAULT PRIVILEGES IN SCHEMA public"
                " GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {}"
            ).format(sql.Identifier(API_ROLE))
        )
    return passwords


def role_urls(admin_url: str, passwords: Mapping[str, str]) -> dict[str, str]:
    """Build each role's address: direct for migrations, pooled for the API."""
    options = _connection_options(admin_url)
    host, database = options["host"], options["dbname"]
    endpoint, _, domain = host.partition(".")
    port = f":{options['port']}" if "port" in options else ""
    hosts = {MIGRATION_ROLE: host, API_ROLE: f"{endpoint}-pooler.{domain}" if domain else host}
    return {
        role: f"postgresql://{role}:{password}@{hosts[role]}{port}/{database}"
        for role, password in passwords.items()
    }


def _connection_options(admin_url: str) -> dict[str, str]:
    given = conninfo_to_dict(admin_url)
    if missing := {"host", "user", "dbname"} - given.keys():
        raise ValueError(f"The address has no {', '.join(sorted(missing))}.")
    options = {
        key: str(value)
        for key, value in given.items()
        if key in {"host", "port", "user", "password", "dbname"} and value is not None
    }
    options["host"] = options["host"].replace("-pooler.", ".", 1)
    options["connect_timeout"] = "15"
    if options["host"] not in _LOCAL_HOSTS:
        options |= VERIFIED_TLS
    return options


def import_content_file(path: Path, settings: Settings) -> ImportResult:
    """Validate the whole file, then apply it in one transaction."""
    content = ContentFile.model_validate_json(path.read_bytes()).to_content(path.parent)
    engine = create_database_engine(settings)
    try:
        with create_session_factory(engine)() as session:
            media = MediaStore(session, create_storage(settings))

            def store_image(source: ImageSource) -> UUID:
                return media.store(source.data, source.alt_text).id

            def store_document(source: DocumentSource) -> UUID:
                return media.store_document(source.data, source.file_name).id

            return import_content(
                content, SqlContentWriter(session), store_image, store_document, session
            )
    finally:
        engine.dispose()


def _blob_credentials(token: str) -> AbstractContextManager[object]:
    """An SDK session that uses the token the owner entered, never the environment."""
    store_id = token.removeprefix("vercel_blob_rw_").partition("_")[0]
    credentials = blob.BlobCredentials(token=token, store_id=store_id)
    options = blob.SyncBlobServiceOptions(credentials_factory=lambda: credentials)
    return blob_session(service_options=[options])


def _run_import(path: Path, production: bool) -> int:
    if production:
        url = getpass("API connection string from Vercel (input stays hidden): ").strip()
        token = getpass("Blob read-write token from Vercel (input stays hidden): ").strip()
        settings = Settings(environment="production", database_url=PostgresDsn(url))
        scope: AbstractContextManager[object] = _blob_credentials(token)
    else:
        settings, scope = load_settings(), nullcontext()
    try:
        with scope:
            result = import_content_file(path, settings)
    except ValidationError as error:
        for problem in error.errors():
            place = ".".join(str(part) for part in problem["loc"]) or "file"
            print(f"{place}: {problem['msg']}", file=sys.stderr)
        return 1
    except (AppError, InvalidImageError, InvalidDocumentError, OSError) as error:
        print(f"Failed: {error}", file=sys.stderr)
        return 1
    except (SQLAlchemyError, blob.BlobError) as error:
        # Messages can repeat parts of an address or token, so only the kind is shown.
        print(f"Failed: {type(error).__name__}. Nothing was changed.", file=sys.stderr)
        return 1
    print(
        f"Imported {result.projects} projects ({result.published_projects} published), "
        f"{result.skills} skills in {result.categories} categories, "
        f"{result.experiences} experiences" + (", and the profile." if result.profile else ".")
    )
    return 0


def _copy(text: str) -> None:
    subprocess.run([CLIPBOARD_COMMAND], input=text, text=True, check=True)  # noqa: S603 -- a fixed system command


def _hand_over(label: str, secret: str) -> None:
    _copy(secret)
    input(f"{label} is on the clipboard. Paste it where the runbook says, then press Enter. ")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser(
        "create-database-roles", help="create the database roles, or replace their passwords"
    )
    importer = commands.add_parser(
        "import-content", help="replace projects, skills and the profile with a file's content"
    )
    importer.add_argument("file", type=Path, help="the content file, with images beside it")
    importer.add_argument(
        "--production", action="store_true", help="write to production instead of locally"
    )
    arguments = parser.parse_args()
    if arguments.command == "import-content":
        return _run_import(arguments.file, arguments.production)
    if not CLIPBOARD_COMMAND.exists():
        print("This command hands over secrets through the macOS clipboard.", file=sys.stderr)
        return 1

    admin_url = getpass("Owner connection string from Neon (input stays hidden): ").strip()
    try:
        urls = role_urls(admin_url, create_database_roles(admin_url))
    except (psycopg.Error, ValueError) as error:
        # Messages can repeat parts of the address, so only the kind of failure is shown.
        print(f"Failed: {type(error).__name__}. Check the connection string.", file=sys.stderr)
        return 1
    try:
        _hand_over("The API address", urls[API_ROLE])
        _hand_over("The migration address", urls[MIGRATION_ROLE])
    finally:
        _copy("")
    print("Done. The clipboard is empty again.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
