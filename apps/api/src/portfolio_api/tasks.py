"""Commands the owner runs on their own machine. They never print or store a secret."""

import argparse
import secrets
import subprocess
import sys
from getpass import getpass
from pathlib import Path
from typing import TYPE_CHECKING

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo

from portfolio_api.shared.database import VERIFIED_TLS

if TYPE_CHECKING:
    from collections.abc import Mapping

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
    parser.parse_args()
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
