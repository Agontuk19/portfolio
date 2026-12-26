"""Writes the OpenAPI document from which TypeScript types are generated (ADR-0008)."""

import argparse
import json
import sys
from pathlib import Path

from pydantic import PostgresDsn

from portfolio_api.main import build_app
from portfolio_api.shared.config import ServerSettings

_OUTPUT = Path(__file__).parents[2] / "openapi.json"


def render_openapi() -> str:
    # The application is never started, so this address is never used.
    settings = ServerSettings(
        environment="local",
        database_url=PostgresDsn("postgresql+psycopg://unused@localhost/unused"),
    )
    return json.dumps(build_app(settings).openapi(), indent=2, sort_keys=True) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if the file is out of date")
    check_only = parser.parse_args().check

    document = render_openapi()
    if not check_only:
        _OUTPUT.write_text(document)
        return 0
    if _OUTPUT.exists() and _OUTPUT.read_text() == document:
        return 0
    sys.stderr.write("openapi.json is out of date. Run: pnpm generate:api\n")
    return 1


if __name__ == "__main__":
    sys.exit(main())
