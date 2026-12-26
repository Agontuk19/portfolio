"""Base errors that any layer may raise. Must stay free of framework imports."""


class AppError(Exception):
    """An expected failure with a stable, machine-readable code."""

    code = "internal_error"
    # Seconds after which trying again can help.
    retry_after: int | None = None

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


class UnauthenticatedError(AppError):
    """The caller did not prove who they are."""

    code = "unauthenticated"


class RateLimitedError(AppError):
    """Too many attempts in the current window."""

    code = "rate_limited"

    def __init__(self, retry_after: int) -> None:
        super().__init__("Too many attempts. Try again later.")
        self.retry_after = retry_after


class InvalidFieldError(InvalidContentError):
    """One field broke a rule that only the application can check."""

    def __init__(self, field: str, message: str) -> None:
        super().__init__("One or more fields are invalid.")
        self.field = field
        self.message = message


class ConflictError(AppError):
    """The request does not fit the current state."""

    code = "conflict"


class UnsupportedMediaError(AppError):
    """The file is not of an accepted type."""

    code = "unsupported_media_type"


class PayloadTooLargeError(AppError):
    code = "payload_too_large"
