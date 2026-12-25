"""Base errors that any layer may raise. Must stay free of framework imports."""


class AppError(Exception):
    """An expected failure with a stable, machine-readable code."""

    code = "internal_error"

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class UnavailableError(AppError):
    """A dependency the request needs cannot be used right now."""

    code = "unavailable"


class NotFoundError(AppError):
    """The resource does not exist or, for visitors, is not published."""

    code = "not_found"


class InvalidContentError(AppError):
    """Input broke a rule that only the application can check."""

    code = "validation_error"
