import hmac
from collections.abc import Callable  # noqa: TC003 -- FastAPI reads annotations at runtime
from ipaddress import IPv4Address, IPv6Address  # noqa: TC003 -- FastAPI reads annotations at runtime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Response

from portfolio_api.modules.identity.application.change_password import ChangePassword  # noqa: TC001 -- FastAPI reads annotations at runtime
from portfolio_api.modules.identity.application.ports import Session
from portfolio_api.modules.identity.application.sign_in import SignIn  # noqa: TC001 -- FastAPI reads annotations at runtime
from portfolio_api.modules.identity.dependencies import (
    Bearer,
    Now,
    Process,
    change_password,
    clean_up,
    current_session,
    end_session,
    sign_in,
)
from portfolio_api.modules.identity.presentation.schemas import (
    LoginInput,
    LoginResult,
    PasswordInput,
    SessionInfo,
)
from portfolio_api.shared.errors import UnauthenticatedError
from portfolio_api.shared.problems import Problem


def never_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/auth", tags=["identity"], dependencies=[Depends(never_store)])
# Called by the hosting platform, not by the website.
maintenance_router = APIRouter(prefix="/internal", include_in_schema=False)

# FastAPI types its `responses` argument with Any.
_UNAUTHENTICATED: dict[int | str, dict[str, Any]] = {
    401: {"model": Problem, "description": "Not signed in, or the sign-in failed"}
}
_LIMITED: dict[int | str, dict[str, Any]] = {
    429: {"model": Problem, "description": "Too many attempts"},
    503: {"model": Problem, "description": "Too many sign-ins at once"},
}
CurrentSession = Annotated[Session, Depends(current_session)]


@router.post("/login", operation_id="login", responses=_UNAUTHENTICATED | _LIMITED)
def login(
    body: LoginInput,
    address: Annotated[IPv4Address | IPv6Address, Header(alias="X-Client-IP")],
    use_case: Annotated[SignIn, Depends(sign_in)],
    process: Process,
    now: Now,
) -> LoginResult:
    """Check both factors and open a session. Every failure looks the same."""
    opened = use_case(
        body.email,
        body.password.get_secret_value(),
        body.totp_code,
        process.hash_address(address),
        now,
    )
    return LoginResult(token=opened.token, expires_at=opened.expires_at)


@router.get("/session", operation_id="getSession", responses=_UNAUTHENTICATED)
def get_session(session: CurrentSession) -> SessionInfo:
    return SessionInfo(email=session.email, expires_at=session.expires_at)


@router.post(
    "/logout",
    operation_id="logout",
    status_code=204,
    responses=_UNAUTHENTICATED,
    dependencies=[Depends(end_session)],
)
def logout() -> None:
    """End the current session."""


@router.put(
    "/password",
    operation_id="changePassword",
    status_code=204,
    responses=_UNAUTHENTICATED | _LIMITED,
)
def put_password(
    body: PasswordInput,
    session: CurrentSession,
    use_case: Annotated[ChangePassword, Depends(change_password)],
    now: Now,
) -> None:
    """Replace the password after checking both factors again. Ends every other session."""
    use_case(
        session,
        body.current_password.get_secret_value(),
        body.new_password.get_secret_value(),
        body.totp_code,
        now,
    )


@maintenance_router.get("/maintenance", status_code=204)
def run_maintenance(
    bearer: Bearer, process: Process, remove: Annotated[Callable[[], None], Depends(clean_up)]
) -> None:
    """Delete what the retention rules no longer allow to be kept. Safe to repeat."""
    given = bearer.credentials if bearer else ""
    if not hmac.compare_digest(given.encode(), process.cron_secret.encode()):
        raise UnauthenticatedError("This endpoint is for scheduled work only.")
    remove()
