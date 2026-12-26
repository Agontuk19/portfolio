"""Turns every error into an RFC 9457 problem response."""

from http import HTTPStatus
from typing import TYPE_CHECKING, Any

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeoutError
from starlette.exceptions import HTTPException

from portfolio_api.shared.errors import (
    AppError,
    ConflictError,
    InvalidContentError,
    InvalidFieldError,
    NotFoundError,
    PayloadTooLargeError,
    RateLimitedError,
    UnauthenticatedError,
    UnavailableError,
    UnsupportedMediaError,
)

if TYPE_CHECKING:
    from fastapi import FastAPI, Request

MEDIA_TYPE = "application/problem+json"

_STATUS_BY_ERROR: dict[type[AppError], HTTPStatus] = {
    ConflictError: HTTPStatus.CONFLICT,
    PayloadTooLargeError: HTTPStatus.CONTENT_TOO_LARGE,
    UnsupportedMediaError: HTTPStatus.UNSUPPORTED_MEDIA_TYPE,
    InvalidContentError: HTTPStatus.UNPROCESSABLE_ENTITY,
    NotFoundError: HTTPStatus.NOT_FOUND,
    RateLimitedError: HTTPStatus.TOO_MANY_REQUESTS,
    UnauthenticatedError: HTTPStatus.UNAUTHORIZED,
    UnavailableError: HTTPStatus.SERVICE_UNAVAILABLE,
}
# Seconds a client should wait before retrying when the database is out of reach.
_RETRY_AFTER = "5"
_CODE_BY_STATUS = {
    HTTPStatus.NOT_FOUND: "not_found",
    HTTPStatus.METHOD_NOT_ALLOWED: "method_not_allowed",
}


class FieldProblem(BaseModel):
    field: str
    code: str
    message: str


class Problem(BaseModel):
    type: str = "about:blank"
    title: str
    status: int
    code: str
    detail: str
    errors: list[FieldProblem] | None = None


def _respond(
    status: HTTPStatus, code: str, detail: str, errors: list[FieldProblem] | None = None
) -> JSONResponse:
    problem = Problem(
        title=status.phrase, status=status.value, code=code, detail=detail, errors=errors
    )
    content = problem.model_dump(exclude={"errors"} if errors is None else None)
    return JSONResponse(content, status_code=status.value, media_type=MEDIA_TYPE)


def document_problems(app: FastAPI) -> None:
    """Describe error responses as they are really sent.

    FastAPI documents every model as `application/json`, and documents its own
    validation error, which `install_problem_handlers` replaces.
    """
    generate = app.openapi

    def openapi() -> dict[str, Any]:
        if app.openapi_schema is not None:
            return app.openapi_schema
        document = generate()
        problem = {"$ref": "#/components/schemas/Problem"}
        for path in document.get("paths", {}).values():
            for operation in path.values():
                for status, response in operation["responses"].items():
                    if int(status) >= HTTPStatus.BAD_REQUEST:
                        response["content"] = {MEDIA_TYPE: {"schema": problem}}
        for replaced in ("HTTPValidationError", "ValidationError"):
            document.get("components", {}).get("schemas", {}).pop(replaced, None)
        return document

    app.openapi = openapi  # type: ignore[method-assign]  # FastAPI's documented extension point


def install_problem_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    def handle_app_error(_: Request, error: AppError) -> JSONResponse:
        status = next(
            (code for kind, code in _STATUS_BY_ERROR.items() if isinstance(error, kind)),
            HTTPStatus.INTERNAL_SERVER_ERROR,
        )
        fields = (
            [FieldProblem(field=error.field, code="invalid", message=error.message)]
            if isinstance(error, InvalidFieldError)
            else None
        )
        response = _respond(status, error.code, error.detail, fields)
        if error.retry_after is not None:
            response.headers["Retry-After"] = str(error.retry_after)
        return response

    @app.exception_handler(OperationalError)
    @app.exception_handler(PoolTimeoutError)
    def handle_database_unavailable(_: Request, __: Exception) -> JSONResponse:
        # The driver's message can contain the address, so it is not repeated.
        response = _respond(
            HTTPStatus.SERVICE_UNAVAILABLE, UnavailableError.code, "The database is unavailable."
        )
        response.headers["Retry-After"] = _RETRY_AFTER
        return response

    @app.exception_handler(RequestValidationError)
    def handle_validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        # The rejected input is left out on purpose: it may be sensitive.
        fields = [
            FieldProblem(
                field=".".join(str(part) for part in item["loc"][1:]),
                code=item["type"],
                message=item["msg"],
            )
            for item in error.errors()
        ]
        return _respond(
            HTTPStatus.UNPROCESSABLE_ENTITY,
            "validation_error",
            "One or more fields are invalid.",
            fields,
        )

    @app.exception_handler(HTTPException)
    def handle_http_exception(_: Request, error: HTTPException) -> JSONResponse:
        status = HTTPStatus(error.status_code)
        response = _respond(status, _CODE_BY_STATUS.get(status, "http_error"), status.phrase)
        response.headers.update(error.headers or {})
        return response

    @app.exception_handler(Exception)
    def handle_unexpected_error(_: Request, __: Exception) -> JSONResponse:
        # Uvicorn logs the exception, so logging it here would record it twice.
        return _respond(
            HTTPStatus.INTERNAL_SERVER_ERROR, "internal_error", "An unexpected error occurred."
        )
