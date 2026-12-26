from collections.abc import Callable  # noqa: TC003 -- FastAPI reads parameter annotations at runtime
from typing import Annotated
from uuid import UUID  # noqa: TC003 -- FastAPI reads parameter annotations at runtime

from fastapi import APIRouter, Depends, Response

from portfolio_api.modules.media.application.documents import PDF
from portfolio_api.modules.media.application.images import WEBP
from portfolio_api.modules.media.application.reading import MediaContent  # noqa: TC001 -- FastAPI reads parameter annotations at runtime
from portfolio_api.modules.media.dependencies import media_reader
from portfolio_api.shared.problems import Problem

# The bytes behind an ID never change.
# Browsers and Vercel's CDN keep files for a year. The CDN caches only with s-maxage.
IMMUTABLE = "public, max-age=31536000, s-maxage=31536000, immutable"

router = APIRouter(prefix="/media", tags=["media"])


@router.get(
    "/{media_id}/content",
    operation_id="getMediaContent",
    response_class=Response,
    responses={
        200: {"content": {WEBP: {}, PDF: {}}, "description": "The image or document"},
        404: {"model": Problem, "description": "No such file"},
    },
)
def get_media_content(
    media_id: UUID, read: Annotated[Callable[[UUID], MediaContent], Depends(media_reader)]
) -> Response:
    content = read(media_id)
    headers = {"Cache-Control": IMMUTABLE}
    if content.file_name is not None:
        # Shown in the browser, with this name if saved. The name was checked when stored.
        headers["Content-Disposition"] = f'inline; filename="{content.file_name}"'
    return Response(content.data, media_type=content.content_type, headers=headers)
