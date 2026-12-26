# Database Architecture

The PostgreSQL design. SQLAlchemy models and migrations implement this document. Changing the design means changing this document in the same pull request.

## Conventions

- PostgreSQL 18, the same major version in every environment.
- **Keys:** `uuid`, default `gen_random_uuid()`, unless stated. Join tables use composite keys.
- **Limits:** `varchar(n)` is the length limit for both the database and the API.
- **Timestamps:** `timestamptz` in UTC. Every entity has `created_at`, and editable ones have `updated_at`, maintained by the application.
- **States:** `varchar` with a check constraint, not a PostgreSQL enum, because values are then easier to change in a migration.
- **Text:** values are trimmed by the API. Required text also has a check that it is not blank.
- **Slugs:** match `^[a-z0-9]+(-[a-z0-9]+)*$`.
- **Links:** begin with `https://`.
- **Constraint names:** `pk_`, `fk_`, `uq_`, `ck_` and `ix_`, followed by the table and columns.

## Module ownership

A module reads and writes only its own tables.

| Module | Tables |
| --- | --- |
| `identity` | `admin_users`, `admin_sessions` |
| `media` | `media_assets` |
| `portfolio` | `site_profile`, `skill_categories`, `skills`, `projects`, `project_skills`, `publications`, `experiences`, `experience_events`, `experience_event_photos`, `education` |
| `blog` | `blog_posts`, `blog_tags`, `blog_post_tags` |
| `contact` | `contact_messages` |
| `insights` | `page_view_counts`, `visitor_counts`, `daily_visitors` |
| `shared` (technical) | `rate_limit_counters`, `audit_events` |

## Entity relationships

```mermaid
erDiagram
    admin_users ||--o{ admin_sessions : "has"
    skill_categories |o--o{ skills : "groups"
    projects ||--o{ project_skills : "uses"
    skills ||--o{ project_skills : "labels"
    experiences ||--o{ experience_events : "includes"
    experience_events ||--o{ experience_event_photos : "shows"
    media_assets ||--o{ experience_event_photos : "pictures"
    media_assets |o--o| site_profile : "portrait"
    media_assets |o--o{ projects : "covers"
    media_assets |o--o{ blog_posts : "covers"
    blog_posts ||--o{ blog_post_tags : "has"
    blog_tags ||--o{ blog_post_tags : "labels"

    admin_users {
        uuid id PK
        varchar email UK
        varchar password_hash
        timestamptz password_changed_at
        bigint last_totp_step
        smallint totp_failure_count
        timestamptz totp_last_failed_at
        timestamptz created_at
        timestamptz updated_at
    }
    admin_sessions {
        uuid id PK
        uuid admin_user_id FK
        bytea token_hash UK
        timestamptz created_at
        timestamptz last_seen_at
        timestamptz expires_at
    }
    media_assets {
        uuid id PK
        varchar object_name UK
        varchar alt_text
        varchar content_type
        integer byte_size
        integer width
        integer height
        varchar file_name
        timestamptz created_at
        timestamptz updated_at
    }
    site_profile {
        uuid id PK
        varchar display_name
        varchar headline
        jsonb roles
        text home_intro_markdown
        text about_markdown
        uuid portrait_media_id FK
        varchar location
        varchar public_email
        uuid resume_media_id FK
        jsonb links
        jsonb research
        timestamptz created_at
        timestamptz updated_at
    }
    skill_categories {
        uuid id PK
        varchar name UK
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    skills {
        uuid id PK
        uuid category_id FK
        varchar slug UK
        varchar name UK
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    projects {
        uuid id PK
        varchar slug UK
        varchar title
        varchar summary
        text body_markdown
        varchar area
        varchar role
        varchar repository_url
        varchar demo_url
        uuid cover_media_id FK
        date started_on
        date ended_on
        boolean is_featured
        integer sort_order
        varchar status
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }
    project_skills {
        uuid project_id PK, FK
        uuid skill_id PK, FK
        integer sort_order
    }
    publications {
        uuid id PK
        varchar title
        text_array authors
        varchar publication_type
        varchar venue
        smallint publication_year
        smallint publication_month
        text abstract
        varchar doi UK
        varchar url
        varchar pdf_url
        varchar code_url
        text bibtex
        boolean is_featured
        varchar status
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }
    experiences {
        uuid id PK
        varchar organization
        varchar organization_url
        varchar role
        varchar employment_type
        varchar location
        date started_on
        date ended_on
        text description_markdown
        timestamptz created_at
        timestamptz updated_at
    }
    experience_events {
        uuid id PK
        uuid experience_id FK
        varchar title
        varchar format
        varchar venue
        date started_on
        date ended_on
        text description_markdown
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    experience_event_photos {
        uuid event_id PK, FK
        uuid media_id PK, FK
        integer sort_order
    }
    education {
        uuid id PK
        varchar institution
        varchar institution_url
        varchar qualification
        varchar field_of_study
        varchar location
        varchar grade
        date started_on
        date ended_on
        text description_markdown
        timestamptz created_at
        timestamptz updated_at
    }
    blog_posts {
        uuid id PK
        varchar slug UK
        varchar title
        varchar summary
        text body_markdown
        uuid cover_media_id FK
        varchar status
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }
    blog_tags {
        uuid id PK
        varchar slug UK
        varchar name UK
        timestamptz created_at
        timestamptz updated_at
    }
    blog_post_tags {
        uuid post_id PK, FK
        uuid tag_id PK, FK
    }
    contact_messages {
        uuid id PK
        varchar sender_name
        varchar sender_email
        varchar subject
        text message
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
    page_view_counts {
        date view_date PK
        varchar path PK
        varchar source_type PK
        integer views
    }
    visitor_counts {
        date view_date PK
        varchar country PK
        varchar device PK
        integer visitors
    }
    daily_visitors {
        date view_date PK
        bytea visitor_hash PK
    }
    rate_limit_counters {
        varchar scope PK
        bytea subject_hash PK
        timestamptz window_started_at PK
        integer attempts
    }
    audit_events {
        uuid id PK
        varchar event_type
        bytea subject_hash
        jsonb details
        timestamptz created_at
    }
```

## Data dictionary

Unless noted, `id` is `uuid` with default `gen_random_uuid()`, and `created_at` and `updated_at` are `timestamptz`, required, default `now()`. They are omitted below. "Null" means the column accepts `NULL`.

### admin_users

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `email` | `varchar(254)` | No | | Stored in lower case. Unique. |
| `password_hash` | `varchar(255)` | No | | Encoded Argon2id string |
| `password_changed_at` | `timestamptz` | No | `now()` | |
| `last_totp_step` | `bigint` | Yes | | Last accepted TOTP time step. At least 0. `NULL` until the first sign-in. |
| `totp_failure_count` | `smallint` | No | `0` | Consecutive wrong codes with a correct password. At least 0. |
| `totp_last_failed_at` | `timestamptz` | Yes | | Required when the count is above 0 |

The TOTP secret is not stored here. It is a Vercel secret variable ([ADR-0018](../decisions/0018-free-hosting.md)). After the password is verified, one short transaction locks the row, applies the [throttle](../security/security-architecture.md#account-level-throttling), checks the code and records the result. Simultaneous requests are therefore handled one at a time: a code cannot be used twice, and parallel guesses cannot avoid the delay.

A unique index on the constant expression `(true)` limits the table to one row. Supporting more administrators would also need per-user TOTP secrets and a new decision.

### admin_sessions

A row exists only after both factors pass. No `updated_at`.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `admin_user_id` | `uuid` | No | | → `admin_users`, on delete cascade |
| `token_hash` | `bytea` | No | | SHA-256 of the token. Exactly 32 bytes. Unique. |
| `last_seen_at` | `timestamptz` | No | `now()` | Updated at most once a minute |
| `expires_at` | `timestamptz` | No | | Absolute expiry. Later than `created_at`. |

### media_assets

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `object_name` | `varchar(255)` | No | | Generated by the server. Unique. |
| `alt_text` | `varchar(300)` | No | | Empty string means decorative. Always empty for a document. |
| `content_type` | `varchar(50)` | No | | `image/webp`, or `application/pdf` for the resume |
| `byte_size` | `integer` | No | | Greater than 0 |
| `width` | `integer` | Yes | | Greater than 0 for an image, null for a document |
| `height` | `integer` | Yes | | Greater than 0 for an image, null for a document |
| `file_name` | `varchar(120)` | Yes | | Required for a document and null for an image. Letters, digits, `.`, `-` and `_`, ending in `.pdf`. |

One check constraint keeps the kinds apart: an image has a size and no file name, a document has a file name and no size.

### site_profile

Content of Home and About ([ADR-0015](../decisions/0015-editable-home-and-about.md)). A unique index on `(true)` limits the table to one row. It is created by the first save, not by a migration.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `display_name` | `varchar(100)` | No | | Also used in page metadata |
| `headline` | `varchar(200)` | No | | Also the default page description |
| `roles` | `jsonb` | No | `'[]'` | Must be an array. Short identity lines shown one after another under the name, at most 5 of 40 characters, validated by the API. |
| `home_intro_markdown` | `text` | Yes | | |
| `about_markdown` | `text` | Yes | | |
| `portrait_media_id` | `uuid` | Yes | | → `media_assets`, on delete restrict |
| `location` | `varchar(120)` | Yes | | |
| `public_email` | `varchar(254)` | Yes | | Shown publicly. Unrelated to the sign-in email. |
| `resume_media_id` | `uuid` | Yes | | → `media_assets` (a PDF), on delete restrict. Opened from the home page. |
| `links` | `jsonb` | No | `'[]'` | Must be an array. Ordered objects with `label` and `url`, validated by the API. |
| `research` | `jsonb` | No | `'[]'` | Must be an array. Work not published yet, as ordered objects with only `title` and `status`. Published work goes in `publications`. |

Links and roles are stored as JSON because they are only displayed in order and are always saved together.

### skill_categories

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `name` | `varchar(80)` | No | | Unique ignoring case |
| `sort_order` | `integer` | No | `0` | At least 0 |

### skills

One vocabulary serves both the Skills page and project technologies, so that "PostgreSQL" is not maintained twice.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `category_id` | `uuid` | Yes | | → `skill_categories`, on delete restrict. `NULL` hides the skill from the Skills page. |
| `slug` | `varchar(80)` | No | | Slug. Unique. |
| `name` | `varchar(80)` | No | | Unique ignoring case |
| `sort_order` | `integer` | No | `0` | At least 0 |

### projects

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `slug` | `varchar(120)` | No | | Slug. Unique. |
| `title` | `varchar(160)` | No | | |
| `summary` | `varchar(400)` | No | | |
| `body_markdown` | `text` | Yes | | Case study |
| `area` | `varchar(60)` | Yes | | Field of work, such as computer vision. The Projects page groups by it. Not blank. |
| `role` | `varchar(120)` | Yes | | Owner's role in the project |
| `repository_url` | `varchar(2048)` | Yes | | Link |
| `demo_url` | `varchar(2048)` | Yes | | Link |
| `cover_media_id` | `uuid` | Yes | | → `media_assets`, on delete restrict |
| `started_on` | `date` | Yes | | |
| `ended_on` | `date` | Yes | | Requires `started_on` and is not before it |
| `is_featured` | `boolean` | No | `false` | |
| `sort_order` | `integer` | No | `0` | At least 0 |
| `status` | `varchar(20)` | No | `'draft'` | `draft` or `published` |
| `published_at` | `timestamptz` | Yes | | See [publication state](#publication-state) |

### project_skills

Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `project_id` | `uuid` | No | | → `projects`, on delete cascade |
| `skill_id` | `uuid` | No | | → `skills`, on delete restrict |
| `sort_order` | `integer` | No | `0` | Display order within the project |

### publications

Publications have no page of their own, so they have no slug.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `title` | `varchar(300)` | No | | |
| `authors` | `text[]` | No | | At least one, in order |
| `publication_type` | `varchar(20)` | No | | `journal`, `conference`, `workshop`, `preprint`, `thesis` or `other` |
| `venue` | `varchar(200)` | Yes | | |
| `publication_year` | `smallint` | No | | 1900 to 2100 |
| `publication_month` | `smallint` | Yes | | 1 to 12 |
| `abstract` | `text` | Yes | | |
| `doi` | `varchar(255)` | Yes | | Without the resolver prefix, in lower case. Unique. |
| `url` | `varchar(2048)` | Yes | | Link |
| `pdf_url` | `varchar(2048)` | Yes | | Link |
| `code_url` | `varchar(2048)` | Yes | | Link |
| `bibtex` | `text` | Yes | | |
| `is_featured` | `boolean` | No | `false` | |
| `status` | `varchar(20)` | No | `'draft'` | `draft` or `published` |
| `published_at` | `timestamptz` | Yes | | When it was published on this site, not when the paper appeared |

Authors are an array because they are only displayed in order and never queried as entities.

### experiences

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `organization` | `varchar(160)` | No | | |
| `organization_url` | `varchar(2048)` | Yes | | Link |
| `role` | `varchar(160)` | No | | |
| `employment_type` | `varchar(20)` | No | | `full_time`, `part_time`, `contract`, `internship`, `freelance` or `volunteer` |
| `location` | `varchar(120)` | Yes | | |
| `started_on` | `date` | No | | |
| `ended_on` | `date` | Yes | | `NULL` means current. Not before `started_on`. |
| `description_markdown` | `text` | Yes | | |

### experience_events

Something organized or done in a role, such as a workshop.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `experience_id` | `uuid` | No | | Deleted with its experience |
| `title` | `varchar(160)` | No | | |
| `format` | `varchar(60)` | No | | Such as "Workshop" |
| `venue` | `varchar(120)` | Yes | | |
| `started_on` | `date` | Yes | | |
| `ended_on` | `date` | Yes | | Only for an event longer than a day. Needs `started_on`, and not before it. |
| `description_markdown` | `text` | Yes | | |
| `sort_order` | `integer` | No | `0` | At least 0 |

`experience_event_photos` links an event to its images, with a `sort_order`. Links are deleted with the event. An image in use cannot be deleted.

### education

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `institution` | `varchar(160)` | No | | |
| `institution_url` | `varchar(2048)` | Yes | | Link |
| `qualification` | `varchar(160)` | No | | |
| `field_of_study` | `varchar(160)` | Yes | | |
| `location` | `varchar(120)` | Yes | | |
| `grade` | `varchar(60)` | Yes | | |
| `started_on` | `date` | No | | |
| `ended_on` | `date` | Yes | | `NULL` means current. Not before `started_on`. |
| `description_markdown` | `text` | Yes | | |

Experience and education have no draft state. They are short factual entries that go live when saved.

### blog_posts

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `slug` | `varchar(120)` | No | | Slug. Unique. |
| `title` | `varchar(160)` | No | | |
| `summary` | `varchar(400)` | No | | |
| `body_markdown` | `text` | No | `''` | May be blank only while a draft |
| `cover_media_id` | `uuid` | Yes | | → `media_assets`, on delete restrict |
| `status` | `varchar(20)` | No | `'draft'` | `draft` or `published` |
| `published_at` | `timestamptz` | Yes | | See [publication state](#publication-state) |

### blog_tags

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `slug` | `varchar(60)` | No | | Slug. Unique. |
| `name` | `varchar(60)` | No | | Unique ignoring case |

### blog_post_tags

Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `post_id` | `uuid` | No | | → `blog_posts`, on delete cascade |
| `tag_id` | `uuid` | No | | → `blog_tags`, on delete cascade |

### contact_messages

Contains personal data. No IP address or browser details are stored.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `sender_name` | `varchar(100)` | No | | |
| `sender_email` | `varchar(254)` | No | | |
| `subject` | `varchar(150)` | Yes | | |
| `message` | `text` | No | | At most 5,000 characters, checked in the database |
| `status` | `varchar(20)` | No | `'unread'` | `unread`, `read` or `archived` |

### page_view_counts

Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `view_date` | `date` | No | | UTC |
| `path` | `varchar(200)` | No | | A known public page, without a query string |
| `source_type` | `varchar(20)` | No | | `direct`, `internal`, `search`, `linkedin`, `facebook`, `github`, `social` or `other` |
| `views` | `integer` | No | `0` | At least 0. Incremented with an atomic upsert. |

**Why not an events table?** Individual events are not justified. Basic analytics needs totals, and raw events would add personal data, unbounded growth and a retention job.

### visitor_counts

Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `view_date` | `date` | No | | UTC |
| `country` | `varchar(2)` | No | | Two capital letters. `XX` is unknown. |
| `device` | `varchar(10)` | No | | `phone`, `tablet` or `computer` |
| `visitors` | `integer` | No | `0` | At least 0. Incremented with an atomic upsert. |

### daily_visitors

Who was already counted on a day ([ADR-0021](../decisions/0021-counting-visitors.md)). Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `view_date` | `date` | No | | UTC |
| `visitor_hash` | `bytea` | No | | HMAC-SHA-256 of the date, address and browser name. Exactly 32 bytes. |

### rate_limit_counters

Composite primary key. No timestamps.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `scope` | `varchar(40)` | No | | Rule name, such as `login_ip` |
| `subject_hash` | `bytea` | No | | HMAC-SHA-256 of the limited value. Exactly 32 bytes. |
| `window_started_at` | `timestamptz` | No | | Start of the fixed window |
| `attempts` | `integer` | No | `0` | Incremented with an atomic upsert |

PostgreSQL holds these counters because instances share no memory and a separate cache is not justified.

### audit_events

Security and content events, listed in [audit logging](../security/security-architecture.md#audit-logging). Rows are never updated. No `updated_at`.

| Column | Type | Null | Default | Rules |
| --- | --- | --- | --- | --- |
| `event_type` | `varchar(40)` | No | | An event name from the list |
| `subject_hash` | `bytea` | Yes | | HMAC-SHA-256 of the client address. Exactly 32 bytes. |
| `details` | `jsonb` | No | `'{}'` | An object with the listed fields only. Never personal data. |

## Publication state

Applies to `projects`, `publications` and `blog_posts`.

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> published: publish
    published --> draft: unpublish
```

- `published_at` is set on first publication and never changes or clears afterwards.
- Check constraint: `status = 'draft' OR published_at IS NOT NULL`.
- Published posts must have a body. Check constraint: `status = 'draft' OR btrim(body_markdown) <> ''`.
- A slug can change only while `published_at` is null. The application enforces this. It keeps public addresses stable without a redirects table.

## Deletion

Deletion is permanent. There is no soft delete: unpublishing hides content, and backups cover mistakes.

| Deleting | Effect |
| --- | --- |
| Project or post | Its links to skills or tags are removed. Skills, tags and images remain. |
| Tag | Removed from all posts |
| Skill used by a project | Refused |
| Category containing skills | Refused |
| Image used as a cover or portrait | Refused by the foreign key |
| Image used in Markdown | Refused by an application check, because the database cannot see the reference |
| Administrator | Sessions are removed |
| Site profile | Not offered. It can only be edited. |

Delete the image row first and the stored object after commit. If the second step fails, an unreferenced object remains, which is harmless. The reverse order could leave a broken image.

### Retention

| Data | Kept for |
| --- | --- |
| Contact messages | 12 months from `created_at` |
| Sessions | Until idle or absolute expiry |
| Rate limit counters | 24 hours |
| Audit events | 90 days |
| Page view and visitor totals | Indefinitely, since they contain no personal data |
| Hashes of the day's visitors | Until the first cleanup after the day ends |

A daily [maintenance call](infrastructure.md#scheduled-work) removes expired rows. The same cleanup runs after each successful sign-in, in case the schedule stops. The owner's [exports](infrastructure.md#backup-and-recovery) leave these rows out. Only the four newest are kept.

## Indexes

Tables will hold tens to hundreds of rows, so PostgreSQL often scans them whichever indexes exist. Indexes here protect uniqueness, support foreign keys and cover the few tables that grow.

| Index | Purpose |
| --- | --- |
| Primary keys and unique constraints | Integrity, and lookup by slug and token |
| `(true)` unique on `admin_users`, `site_profile` | At most one row |
| `lower(name)` unique on `skill_categories`, `skills`, `blog_tags` | Uniqueness ignoring case |
| `skills (category_id)` | Foreign key |
| `project_skills (skill_id)` | Foreign key and filtering projects by skill |
| `projects (cover_media_id)`, `blog_posts (cover_media_id)`, `site_profile (portrait_media_id)`, `experience_events (experience_id)`, `experience_event_photos (media_id)` | Foreign key |
| `blog_post_tags (tag_id)` | Foreign key and filtering posts by tag |
| `admin_sessions (admin_user_id)` | Foreign key |
| `blog_posts (published_at DESC, id DESC) WHERE status = 'published'` | Public post list |
| `contact_messages (created_at)` | Listing and retention |
| `rate_limit_counters (window_started_at)` | Cleanup |
| `audit_events (created_at)` | Listing and cleanup |

Not indexed on purpose: `status`, `is_featured` and `sort_order`, which have few distinct values in tiny tables, and experience and education dates. Add an index only with a query plan that shows the need.

## Migrations

The [migration rules](backend-architecture.md#migrations) apply. In addition:

- The baseline migration is empty. Each phase adds only the tables it needs, in this order: `media_assets`, skills, projects and `site_profile`; then `admin_users`, `admin_sessions`, `rate_limit_counters` and `audit_events`; then the remaining content; then messages. Page views and visitors were brought forward to Phase 4.
- **Expand and contract:** add nullable columns or new tables, deploy code that writes both, backfill, switch reads, and remove the old form in a later release.
- Set a short `lock_timeout` so that a blocked migration fails instead of blocking the site.
- Take a Neon snapshot before a destructive migration.
- Recovery means fixing forward. Downgrade functions are for local development.
- CI applies every migration to an empty database and checks that models and schema match.

### Database roles

| Role | Rights |
| --- | --- |
| `portfolio_migrate` | Owns the schema. Used only by the migration step. |
| `portfolio_api` | Select, insert, update and delete. Cannot change the schema. |

Default privileges grant `portfolio_api` access to tables created by `portfolio_migrate`.
