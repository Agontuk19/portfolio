"""Verifies images with Pillow and re-encodes them, which also drops their metadata."""

import io
import warnings
from threading import Lock

from PIL import Image, ImageOps, UnidentifiedImageError

from portfolio_api.modules.media.application.images import (
    MAX_BYTES,
    EncodedImage,
    ImageTooLargeError,
    InvalidImageError,
)
from portfolio_api.shared.errors import UnavailableError

MAX_PIXELS = 40_000_000
# Wider than any place on the site shows an image, even on a sharp screen.
MAX_SIDE = 2560
ACCEPTED_FORMATS = ("JPEG", "PNG", "WEBP")


# A decoded image can take over 100 MB, so each process handles one at a time.
_ONE_AT_A_TIME = Lock()


class PillowEncoder:
    def encode(self, data: bytes) -> EncodedImage:
        if len(data) > MAX_BYTES:
            raise ImageTooLargeError
        if not _ONE_AT_A_TIME.acquire(timeout=5):
            raise UnavailableError("Another image is being processed. Try again in a moment.")
        try:
            return self._encode(data)
        finally:
            _ONE_AT_A_TIME.release()

    def _encode(self, data: bytes) -> EncodedImage:
        try:
            with warnings.catch_warnings():
                # Pillow warns before its own limit. Ours is lower and checked below.
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(data), formats=ACCEPTED_FORMATS) as image:
                    if image.width * image.height > MAX_PIXELS:
                        raise InvalidImageError("The image has more than 40 megapixels.")
                    image.load()
                    upright = ImageOps.exif_transpose(image)
                    upright.thumbnail((MAX_SIDE, MAX_SIDE))
                    mode = "RGBA" if "A" in upright.getbands() else "RGB"
                    output = io.BytesIO()
                    # Nothing but pixels is written: EXIF, XMP and ICC data are left behind.
                    upright.convert(mode).save(output, format="WEBP", quality=88, method=6)
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning,
            OSError,
        ) as error:
            raise InvalidImageError("The file is not a JPEG, PNG or WebP image.") from error
        return EncodedImage(output.getvalue(), upright.width, upright.height)
