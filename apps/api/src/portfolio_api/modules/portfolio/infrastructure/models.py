from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import Id, Timestamp, at_least_zero, is_link, is_slug, not_blank
from portfolio_api.shared.database import Base

_MEDIA = "media_assets.id"


class SiteProfileModel(Base):
    __tablename__ = "site_profile"
    __table_args__ = (
        not_blank("display_name"),
        not_blank("headline"),
        CheckConstraint("jsonb_typeof(links) = 'array'", name="links_is_array"),
        CheckConstraint("jsonb_typeof(research) = 'array'", name="research_is_array"),
        CheckConstraint("jsonb_typeof(roles) = 'array'", name="roles_is_array"),
        # At most one row.
        Index("uq_site_profile_single_row", text("(true)"), unique=True),
        Index("ix_site_profile_portrait_media_id", "portrait_media_id"),
        Index("ix_site_profile_resume_media_id", "resume_media_id"),
    )

    id: Mapped[Id]
    display_name: Mapped[str] = mapped_column(String(100))
    headline: Mapped[str] = mapped_column(String(200))
    # Short identity lines shown one after another under the name.
    roles: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'"))
    home_intro_markdown: Mapped[str | None] = mapped_column(Text)
    about_markdown: Mapped[str | None] = mapped_column(Text)
    portrait_media_id: Mapped[UUID | None] = mapped_column(ForeignKey(_MEDIA, ondelete="RESTRICT"))
    location: Mapped[str | None] = mapped_column(String(120))
    public_email: Mapped[str | None] = mapped_column(String(254))
    resume_media_id: Mapped[UUID | None] = mapped_column(ForeignKey(_MEDIA, ondelete="RESTRICT"))
    links: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, server_default=text("'[]'"))
    # Work that is not published yet: a title and a status, nothing more.
    research: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, server_default=text("'[]'"))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class SkillCategoryModel(Base):
    __tablename__ = "skill_categories"
    __table_args__ = (
        not_blank("name"),
        at_least_zero("sort_order"),
        Index("uq_skill_categories_lower_name", func.lower(text("name")), unique=True),
    )

    id: Mapped[Id]
    name: Mapped[str] = mapped_column(String(80))
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class SkillModel(Base):
    __tablename__ = "skills"
    __table_args__ = (
        is_slug("slug"),
        not_blank("name"),
        at_least_zero("sort_order"),
        Index("uq_skills_lower_name", func.lower(text("name")), unique=True),
        Index("ix_skills_category_id", "category_id"),
    )

    id: Mapped[Id]
    # No category hides the skill from the Skills page.
    category_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("skill_categories.id", ondelete="RESTRICT")
    )
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class ProjectModel(Base):
    __tablename__ = "projects"
    __table_args__ = (
        is_slug("slug"),
        not_blank("title"),
        not_blank("summary"),
        not_blank("area"),
        is_link("repository_url"),
        is_link("demo_url"),
        at_least_zero("sort_order"),
        CheckConstraint("status IN ('draft', 'published')", name="status_is_known"),
        CheckConstraint(
            "status = 'draft' OR published_at IS NOT NULL", name="published_has_published_at"
        ),
        CheckConstraint(
            "ended_on IS NULL OR (started_on IS NOT NULL AND ended_on >= started_on)",
            name="ended_on_after_started_on",
        ),
        Index("ix_projects_cover_media_id", "cover_media_id"),
    )

    id: Mapped[Id]
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(String(400))
    body_markdown: Mapped[str | None] = mapped_column(Text)
    area: Mapped[str | None] = mapped_column(String(60))
    role: Mapped[str | None] = mapped_column(String(120))
    repository_url: Mapped[str | None] = mapped_column(String(2048))
    demo_url: Mapped[str | None] = mapped_column(String(2048))
    cover_media_id: Mapped[UUID | None] = mapped_column(ForeignKey(_MEDIA, ondelete="RESTRICT"))
    started_on: Mapped[date | None] = mapped_column(Date)
    ended_on: Mapped[date | None] = mapped_column(Date)
    is_featured: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'draft'"))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class ExperienceModel(Base):
    __tablename__ = "experiences"
    __table_args__ = (
        not_blank("organization"),
        not_blank("role"),
        is_link("organization_url"),
        CheckConstraint(
            "employment_type IN "
            "('full_time', 'part_time', 'contract', 'internship', 'freelance', 'volunteer')",
            name="employment_type_is_known",
        ),
        CheckConstraint(
            "ended_on IS NULL OR ended_on >= started_on", name="ended_on_after_started_on"
        ),
    )

    id: Mapped[Id]
    organization: Mapped[str] = mapped_column(String(160))
    organization_url: Mapped[str | None] = mapped_column(String(2048))
    role: Mapped[str] = mapped_column(String(160))
    employment_type: Mapped[str] = mapped_column(String(20))
    location: Mapped[str | None] = mapped_column(String(120))
    started_on: Mapped[date] = mapped_column(Date)
    # Empty while the role is current.
    ended_on: Mapped[date | None] = mapped_column(Date)
    description_markdown: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class ExperienceEventModel(Base):
    """Something organized or done in a role."""

    __tablename__ = "experience_events"
    __table_args__ = (
        not_blank("title"),
        not_blank("format"),
        at_least_zero("sort_order"),
        CheckConstraint(
            "ended_on IS NULL OR (started_on IS NOT NULL AND ended_on >= started_on)",
            name="ended_on_after_started_on",
        ),
        Index("ix_experience_events_experience_id", "experience_id"),
    )

    id: Mapped[Id]
    experience_id: Mapped[UUID] = mapped_column(ForeignKey("experiences.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(160))
    # What it was, such as "Workshop".
    format: Mapped[str] = mapped_column(String(60))
    venue: Mapped[str | None] = mapped_column(String(120))
    started_on: Mapped[date | None] = mapped_column(Date)
    # Set only when it ran for more than a day.
    ended_on: Mapped[date | None] = mapped_column(Date)
    description_markdown: Mapped[str | None] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class ExperienceEventPhotoModel(Base):
    __tablename__ = "experience_event_photos"
    __table_args__ = (
        at_least_zero("sort_order"),
        Index("ix_experience_event_photos_media_id", "media_id"),
    )

    event_id: Mapped[UUID] = mapped_column(
        ForeignKey("experience_events.id", ondelete="CASCADE"), primary_key=True
    )
    media_id: Mapped[UUID] = mapped_column(
        ForeignKey(_MEDIA, ondelete="RESTRICT"), primary_key=True
    )
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))


class ProjectSkillModel(Base):
    __tablename__ = "project_skills"
    __table_args__ = (
        at_least_zero("sort_order"),
        Index("ix_project_skills_skill_id", "skill_id"),
    )

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[UUID] = mapped_column(
        ForeignKey("skills.id", ondelete="RESTRICT"), primary_key=True
    )
    sort_order: Mapped[int] = mapped_column(Integer, server_default=text("0"))
