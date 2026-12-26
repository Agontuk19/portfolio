"""The owner's files. `main.py` mounts them where a session is required."""

from collections.abc import Callable, Sequence  # noqa: TC003 -- FastAPI reads annotations at runtime
from datetime import datetime
from typing import Annotated, Any, Self
from uuid import UUID

from fastapi import APIRouter, Depends, Form, Query, UploadFile
from pydantic import BaseModel, ConfigDict, Field, computed_field

from portfolio_api.modules.media.application.images import MAX_BYTES, ImageInfo
from portfolio_api.modules.media.application.managing import ManageMedia, MediaAsset
from portfolio_api.modules.media.dependencies import delete_media, image_uploader, manage_media
from portfolio_api.shared.fields import Blankable
from portfolio_api.shared.problems import Problem

admin_router = APIRouter(prefix="/media", tags=["media admin"])


class UploadedImage(BaseModel):
    id: UUID
    alt_text: str
    width: int
    height: int

    @computed_field  # type: ignore[prop-decorator]  # Pydantic's documented pattern
    @property
    def url(self) -> str:
        """The address on the website, which serves the image through this API."""
        return f"/media/{self.id}"


type AltText = Blankable[Annotated[str, Field(max_length=300)]]


class AltTextInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Blank marks a decorative image.
    alt_text: AltText


class MediaAssetInfo(BaseModel):
    id: UUID
    alt_text: str
    content_type: str
    byte_size: int
    width: Annotated[int | None, Field(description="Images only")]
    height: Annotated[int | None, Field(description="Images only")]
    file_name: Annotated[str | None, Field(description="Documents only")]
    used_by: Annotated[list[str], Field(description="Content that refers to it, by name")]
    created_at: datetime
    updated_at: datetime

    @computed_field  # type: ignore[prop-decorator]  # Pydantic's documented pattern
    @property
    def url(self) -> str:
        return f"/media/{self.id}"

    @classmethod
    def of(cls, asset: MediaAsset, used_by: Sequence[str]) -> Self:
        return cls(
            id=asset.id,
            alt_text=asset.alt_text,
            content_type=asset.content_type,
            byte_size=asset.byte_size,
            width=asset.width,
            height=asset.height,
            file_name=asset.file_name,
            used_by=list(used_by),
            created_at=asset.created_at,
            updated_at=asset.updated_at,
        )


class MediaAssetPage(BaseModel):
    items: list[MediaAssetInfo]
    page: int
    page_size: int
    total: int


# FastAPI types its `responses` argument with Any.
_MISSING: dict[int | str, dict[str, Any]] = {404: {"model": Problem, "description": "No such file"}}
Media = Annotated[ManageMedia, Depends(manage_media)]


@admin_router.get("", operation_id="listMedia")
def list_media(
    media: Media,
    page: Annotated[int, Query(ge=1, le=100_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> MediaAssetPage:
    """Every stored image and document, newest first, with what uses it."""
    found = media.list_page(page, page_size)
    return MediaAssetPage(
        items=[MediaAssetInfo.of(item, found.uses.get(item.id, ())) for item in found.items],
        page=page,
        page_size=page_size,
        total=found.total,
    )


@admin_router.patch("/{media_id}", operation_id="describeImage", responses=_MISSING)
def describe_image(media_id: UUID, body: AltTextInput, media: Media) -> MediaAssetInfo:
    """Change an image's alternative text everywhere it is shown."""
    return MediaAssetInfo.of(*media.describe(media_id, body.alt_text or ""))


@admin_router.delete(
    "/{media_id}",
    operation_id="deleteMedia",
    status_code=204,
    responses=_MISSING | {409: {"model": Problem, "description": "Content still uses it"}},
)
def delete_file(
    media_id: UUID, delete: Annotated[Callable[[UUID], None], Depends(delete_media)]
) -> None:
    """Delete an unused file for good, including its stored bytes."""
    delete(media_id)


@admin_router.post(
    "",
    operation_id="uploadImage",
    status_code=201,
    responses={
        413: {"model": Problem, "description": "Larger than 4 MB"},
        415: {"model": Problem, "description": "Not a JPEG, PNG or WebP image"},
        503: {"model": Problem, "description": "Another image is being processed"},
    },
)
def upload_image(
    file: UploadFile,
    upload: Annotated[Callable[[bytes, str], ImageInfo], Depends(image_uploader)],
    alt_text: Annotated[AltText, Form()] = None,
) -> UploadedImage:
    """Store an image. Uploading the same file again returns the one already stored."""
    # One byte more than allowed is enough to know that a file is too large.
    image = upload(file.file.read(MAX_BYTES + 1), alt_text or "")
    return UploadedImage(
        id=image.id, alt_text=image.alt_text, width=image.width, height=image.height
    )
