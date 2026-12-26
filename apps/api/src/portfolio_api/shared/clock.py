from datetime import UTC, datetime


def current_time() -> datetime:
    """The clock as a dependency, so that tests can control it."""
    return datetime.now(UTC)
