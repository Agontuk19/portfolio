from portfolio_api.shared.errors import InvalidContentError, UnauthenticatedError


class InvalidCredentialsError(UnauthenticatedError):
    """Sign-in failed. Never says which part was wrong, or that a delay is active."""

    code = "invalid_credentials"

    def __init__(self) -> None:
        super().__init__("The email, password or code is wrong.")


class SessionRequiredError(UnauthenticatedError):
    """The session is missing, unknown or expired."""

    code = "session_required"

    def __init__(self) -> None:
        super().__init__("Sign in to continue.")


class ReauthenticationFailedError(InvalidContentError):
    """The current password or the code was wrong while changing the password."""

    code = "reauthentication_failed"

    def __init__(self) -> None:
        super().__init__("The current password or code is wrong.")
