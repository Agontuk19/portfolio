from sqlalchemy import CheckConstraint, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import Id, Timestamp
from portfolio_api.shared.database import Base


class MediaAssetModel(Base):
    __tablename__ = "media_assets"
    __table_args__ = (
        CheckConstraint("byte_size > 0", name="byte_size_positive"),
        # Images have a size in pixels; documents have a file name instead.
        CheckConstraint(
            "(content_type = 'image/webp' AND width > 0 AND height > 0 AND file_name IS NULL)"
            " OR (content_type = 'application/pdf' AND width IS NULL AND height IS NULL"
            " AND file_name IS NOT NULL)",
            name="kind_is_consistent",
        ),
    )

    id: Mapped[Id]
    object_name: Mapped[str] = mapped_column(String(255), unique=True)
    # An empty string marks a decorative image. Always empty for documents.
    alt_text: Mapped[str] = mapped_column(String(300))
    content_type: Mapped[str] = mapped_column(String(50))
    byte_size: Mapped[int] = mapped_column(Integer)
    width: Mapped[int | None] = mapped_column(Integer)
    height: Mapped[int | None] = mapped_column(Integer)
    file_name: Mapped[str | None] = mapped_column(String(120))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]
