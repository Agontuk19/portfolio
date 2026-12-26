import io

import pytest
from PIL import Image

from portfolio_api.modules.media.application.images import ImageTooLargeError, InvalidImageError
from portfolio_api.modules.media.infrastructure import encoder as encoder_module
from portfolio_api.modules.media.infrastructure.encoder import PillowEncoder


def _jpeg_with_location(width: int = 40, height: int = 20) -> bytes:
    exif = Image.Exif()
    exif[0x8825] = {2: (23.0, 48.0, 0.0)}  # GPS latitude, which must not survive
    exif[0x0112] = 6  # Orientation: rotate 90 degrees to display upright
    output = io.BytesIO()
    Image.new("RGB", (width, height), "teal").save(output, format="JPEG", exif=exif)
    return output.getvalue()


def test_images_are_re_encoded_as_webp_without_metadata() -> None:
    encoded = PillowEncoder().encode(_jpeg_with_location())

    with Image.open(io.BytesIO(encoded.data)) as image:
        assert image.format == "WEBP"
        assert not image.getexif()
        assert "exif" not in image.info
        assert "icc_profile" not in image.info


def test_orientation_is_applied_before_it_is_dropped() -> None:
    encoded = PillowEncoder().encode(_jpeg_with_location(width=40, height=20))

    assert (encoded.width, encoded.height) == (20, 40)


def test_a_file_that_is_not_an_image_is_refused() -> None:
    with pytest.raises(InvalidImageError):
        PillowEncoder().encode(b"%PDF-1.7 not an image")


def test_an_accepted_image_type_is_still_checked() -> None:
    output = io.BytesIO()
    Image.new("RGB", (4, 4)).save(output, format="GIF")

    with pytest.raises(InvalidImageError):
        PillowEncoder().encode(output.getvalue())


def test_large_files_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(encoder_module, "MAX_BYTES", 10)

    with pytest.raises(ImageTooLargeError):
        PillowEncoder().encode(_jpeg_with_location())


def test_images_with_too_many_pixels_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(encoder_module, "MAX_PIXELS", 100)

    with pytest.raises(InvalidImageError, match="megapixels"):
        PillowEncoder().encode(_jpeg_with_location())
