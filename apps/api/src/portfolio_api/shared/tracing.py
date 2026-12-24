"""Carries the caller's trace identifier into log entries."""

import re
from typing import TYPE_CHECKING

from starlette.datastructures import Headers

from portfolio_api.shared.logging import trace_id

if TYPE_CHECKING:
    from starlette.types import ASGIApp, Receive, Scope, Send

_TRACEPARENT = re.compile(r"^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$")


class TraceContextMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            match = _TRACEPARENT.match(Headers(scope=scope).get("traceparent", ""))
            trace_id.set(match.group(1) if match else None)
        await self._app(scope, receive, send)
