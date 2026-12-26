"""Media, skills, projects, experiences and the site profile: the first vertical slice."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "experiences",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("organization", sa.String(length=160), nullable=False),
        sa.Column("organization_url", sa.String(length=2048), nullable=True),
        sa.Column("role", sa.String(length=160), nullable=False),
        sa.Column("employment_type", sa.String(length=20), nullable=False),
        sa.Column("location", sa.String(length=120), nullable=True),
        sa.Column("started_on", sa.Date(), nullable=False),
        sa.Column("ended_on", sa.Date(), nullable=True),
        sa.Column("description_markdown", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "btrim(organization) <> ''", name=op.f("ck_experiences_organization_not_blank")
        ),
        sa.CheckConstraint("btrim(role) <> ''", name=op.f("ck_experiences_role_not_blank")),
        sa.CheckConstraint(
            "starts_with(organization_url, 'https://')",
            name=op.f("ck_experiences_organization_url_is_link"),
        ),
        sa.CheckConstraint(
            "employment_type IN "
            "('full_time', 'part_time', 'contract', 'internship', 'freelance', 'volunteer')",
            name=op.f("ck_experiences_employment_type_is_known"),
        ),
        sa.CheckConstraint(
            "ended_on IS NULL OR ended_on >= started_on",
            name=op.f("ck_experiences_ended_on_after_started_on"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_experiences")),
    )
    op.create_table(
        "media_assets",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("object_name", sa.String(length=255), nullable=False),
        sa.Column("alt_text", sa.String(length=300), nullable=False),
        sa.Column("content_type", sa.String(length=50), nullable=False),
        sa.Column("byte_size", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("file_name", sa.String(length=120), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("byte_size > 0", name=op.f("ck_media_assets_byte_size_positive")),
        sa.CheckConstraint(
            "(content_type = 'image/webp' AND width > 0 AND height > 0 AND file_name IS NULL)"
            " OR (content_type = 'application/pdf' AND width IS NULL AND height IS NULL"
            " AND file_name IS NOT NULL)",
            name=op.f("ck_media_assets_kind_is_consistent"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_media_assets")),
        sa.UniqueConstraint("object_name", name=op.f("uq_media_assets_object_name")),
    )
    op.create_table(
        "experience_events",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("experience_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("format", sa.String(length=60), nullable=False),
        sa.Column("venue", sa.String(length=120), nullable=True),
        sa.Column("started_on", sa.Date(), nullable=True),
        sa.Column("ended_on", sa.Date(), nullable=True),
        sa.Column("description_markdown", sa.Text(), nullable=True),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "btrim(format) <> ''", name=op.f("ck_experience_events_format_not_blank")
        ),
        sa.CheckConstraint("btrim(title) <> ''", name=op.f("ck_experience_events_title_not_blank")),
        sa.CheckConstraint(
            "ended_on IS NULL OR (started_on IS NOT NULL AND ended_on >= started_on)",
            name=op.f("ck_experience_events_ended_on_after_started_on"),
        ),
        sa.CheckConstraint(
            "sort_order >= 0", name=op.f("ck_experience_events_sort_order_at_least_zero")
        ),
        sa.ForeignKeyConstraint(
            ["experience_id"],
            ["experiences.id"],
            name=op.f("fk_experience_events_experience_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_experience_events")),
    )
    op.create_index(
        "ix_experience_events_experience_id", "experience_events", ["experience_id"], unique=False
    )
    op.create_table(
        "experience_event_photos",
        sa.Column("event_id", sa.Uuid(), nullable=False),
        sa.Column("media_id", sa.Uuid(), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint(
            "sort_order >= 0", name=op.f("ck_experience_event_photos_sort_order_at_least_zero")
        ),
        sa.ForeignKeyConstraint(
            ["event_id"],
            ["experience_events.id"],
            name=op.f("fk_experience_event_photos_event_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["media_id"],
            ["media_assets.id"],
            name=op.f("fk_experience_event_photos_media_id"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("event_id", "media_id", name=op.f("pk_experience_event_photos")),
    )
    op.create_index(
        "ix_experience_event_photos_media_id", "experience_event_photos", ["media_id"], unique=False
    )
    op.create_table(
        "skill_categories",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("btrim(name) <> ''", name=op.f("ck_skill_categories_name_not_blank")),
        sa.CheckConstraint(
            "sort_order >= 0", name=op.f("ck_skill_categories_sort_order_at_least_zero")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_skill_categories")),
    )
    op.create_index(
        "uq_skill_categories_lower_name",
        "skill_categories",
        [sa.literal_column("lower(name)")],
        unique=True,
    )
    op.create_table(
        "projects",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("summary", sa.String(length=400), nullable=False),
        sa.Column("body_markdown", sa.Text(), nullable=True),
        sa.Column("area", sa.String(length=60), nullable=True),
        sa.Column("role", sa.String(length=120), nullable=True),
        sa.Column("repository_url", sa.String(length=2048), nullable=True),
        sa.Column("demo_url", sa.String(length=2048), nullable=True),
        sa.Column("cover_media_id", sa.Uuid(), nullable=True),
        sa.Column("started_on", sa.Date(), nullable=True),
        sa.Column("ended_on", sa.Date(), nullable=True),
        sa.Column("is_featured", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "status", sa.String(length=20), server_default=sa.text("'draft'"), nullable=False
        ),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("btrim(area) <> ''", name=op.f("ck_projects_area_not_blank")),
        sa.CheckConstraint("btrim(summary) <> ''", name=op.f("ck_projects_summary_not_blank")),
        sa.CheckConstraint("btrim(title) <> ''", name=op.f("ck_projects_title_not_blank")),
        sa.CheckConstraint(
            "starts_with(demo_url, 'https://')", name=op.f("ck_projects_demo_url_is_link")
        ),
        sa.CheckConstraint(
            "starts_with(repository_url, 'https://')",
            name=op.f("ck_projects_repository_url_is_link"),
        ),
        sa.CheckConstraint(
            "slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name=op.f("ck_projects_slug_is_slug")
        ),
        sa.CheckConstraint(
            "status = 'draft' OR published_at IS NOT NULL",
            name=op.f("ck_projects_published_has_published_at"),
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'published')", name=op.f("ck_projects_status_is_known")
        ),
        sa.CheckConstraint(
            "ended_on IS NULL OR (started_on IS NOT NULL AND ended_on >= started_on)",
            name=op.f("ck_projects_ended_on_after_started_on"),
        ),
        sa.CheckConstraint("sort_order >= 0", name=op.f("ck_projects_sort_order_at_least_zero")),
        sa.ForeignKeyConstraint(
            ["cover_media_id"],
            ["media_assets.id"],
            name=op.f("fk_projects_cover_media_id"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_projects")),
        sa.UniqueConstraint("slug", name=op.f("uq_projects_slug")),
    )
    op.create_index("ix_projects_cover_media_id", "projects", ["cover_media_id"], unique=False)
    op.create_table(
        "site_profile",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("display_name", sa.String(length=100), nullable=False),
        sa.Column("headline", sa.String(length=200), nullable=False),
        sa.Column(
            "roles",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
        sa.Column("home_intro_markdown", sa.Text(), nullable=True),
        sa.Column("about_markdown", sa.Text(), nullable=True),
        sa.Column("portrait_media_id", sa.Uuid(), nullable=True),
        sa.Column("location", sa.String(length=120), nullable=True),
        sa.Column("public_email", sa.String(length=254), nullable=True),
        sa.Column("resume_media_id", sa.Uuid(), nullable=True),
        sa.Column(
            "links",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
        sa.Column(
            "research",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "btrim(display_name) <> ''", name=op.f("ck_site_profile_display_name_not_blank")
        ),
        sa.CheckConstraint(
            "btrim(headline) <> ''", name=op.f("ck_site_profile_headline_not_blank")
        ),
        sa.CheckConstraint(
            "jsonb_typeof(links) = 'array'", name=op.f("ck_site_profile_links_is_array")
        ),
        sa.CheckConstraint(
            "jsonb_typeof(research) = 'array'", name=op.f("ck_site_profile_research_is_array")
        ),
        sa.CheckConstraint(
            "jsonb_typeof(roles) = 'array'", name=op.f("ck_site_profile_roles_is_array")
        ),
        sa.ForeignKeyConstraint(
            ["portrait_media_id"],
            ["media_assets.id"],
            name=op.f("fk_site_profile_portrait_media_id"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["resume_media_id"],
            ["media_assets.id"],
            name=op.f("fk_site_profile_resume_media_id"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_site_profile")),
    )
    op.create_index(
        "ix_site_profile_portrait_media_id", "site_profile", ["portrait_media_id"], unique=False
    )
    op.create_index(
        "ix_site_profile_resume_media_id", "site_profile", ["resume_media_id"], unique=False
    )
    op.create_index(
        "uq_site_profile_single_row", "site_profile", [sa.literal_column("(true)")], unique=True
    )
    op.create_table(
        "skills",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("category_id", sa.Uuid(), nullable=True),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("btrim(name) <> ''", name=op.f("ck_skills_name_not_blank")),
        sa.CheckConstraint(
            "slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name=op.f("ck_skills_slug_is_slug")
        ),
        sa.CheckConstraint("sort_order >= 0", name=op.f("ck_skills_sort_order_at_least_zero")),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["skill_categories.id"],
            name=op.f("fk_skills_category_id"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_skills")),
        sa.UniqueConstraint("slug", name=op.f("uq_skills_slug")),
    )
    op.create_index("ix_skills_category_id", "skills", ["category_id"], unique=False)
    op.create_index(
        "uq_skills_lower_name", "skills", [sa.literal_column("lower(name)")], unique=True
    )
    op.create_table(
        "project_skills",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("skill_id", sa.Uuid(), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint(
            "sort_order >= 0", name=op.f("ck_project_skills_sort_order_at_least_zero")
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_project_skills_project_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["skill_id"],
            ["skills.id"],
            name=op.f("fk_project_skills_skill_id"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("project_id", "skill_id", name=op.f("pk_project_skills")),
    )
    op.create_index("ix_project_skills_skill_id", "project_skills", ["skill_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_project_skills_skill_id", table_name="project_skills")
    op.drop_table("project_skills")
    op.drop_index("uq_skills_lower_name", table_name="skills")
    op.drop_index("ix_skills_category_id", table_name="skills")
    op.drop_table("skills")
    op.drop_index("uq_site_profile_single_row", table_name="site_profile")
    op.drop_index("ix_site_profile_portrait_media_id", table_name="site_profile")
    op.drop_index("ix_site_profile_resume_media_id", table_name="site_profile")
    op.drop_table("site_profile")
    op.drop_index("ix_projects_cover_media_id", table_name="projects")
    op.drop_table("projects")
    op.drop_index("uq_skill_categories_lower_name", table_name="skill_categories")
    op.drop_table("skill_categories")
    op.drop_index("ix_experience_event_photos_media_id", table_name="experience_event_photos")
    op.drop_table("experience_event_photos")
    op.drop_index("ix_experience_events_experience_id", table_name="experience_events")
    op.drop_table("experience_events")
    op.drop_table("media_assets")
    op.drop_table("experiences")
