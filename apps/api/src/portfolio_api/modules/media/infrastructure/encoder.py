"""Verifies images with Pillow and re-encodes them, which also drops their metadata."""

import io
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

from portfolio_api.modules.media.application.images import EncodedImage, InvalidImageError

MAX_BYTES = 4 * 1024 * 1024
MAX_PIXELS = 40_000_000
ACCEPTED_FORMATS = ("JPEG", "PNG", "WEBP")


class PillowEncoder:
    def encode(self, data: bytes) -> EncodedImage:
        if len(data) > MAX_BYTES:
            raise InvalidImageError("The image is larger than 4 MB.")
        try:
            with warnings.catch_warnings():
                # Pillow warns before its own limit. Ours is lower and checked below.
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(data), formats=ACCEPTED_FORMATS) as image:
                    if image.width * image.height > MAX_PIXELS:
                        raise InvalidImageError("The image has more than 40 megapixels.")
                    image.load()
                    upright = ImageOps.exif_transpose(image)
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
