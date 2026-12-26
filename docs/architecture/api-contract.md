# API Contract

The design of the FastAPI interface. After an endpoint is implemented, the generated OpenAPI document is authoritative for its exact shape and must agree with this document ([ADR-0008](../decisions/0008-generated-api-types.md)).

The only client is the Next.js server ([ADR-0006](../decisions/0006-browser-to-api-communication.md)). Paths below are relative to `/api/v1`.

## Access levels

| Level | Requires | Used by |
| --- | --- | --- |
| Service | Caller is the `web` service, verified by Vercel deployment protection | Public site |
| Session | Service, plus a valid administrator session | Dashboard |

Everything under `/admin`, and `/auth` except login, requires a session. One dependency on the parent router enforces this, so a new administrative route is protected without further action. With a single owner there are no per-record permissions: a valid session is full authorization.

## Request headers from the BFF

| Header | Content | When |
| --- | --- | --- |
| `x-vercel-trusted-oidc-idp-token` | Short-lived identity token of `web` | Always, except locally |
| `Authorization` | `Bearer <session token>` | Session endpoints |
| `X-Client-IP` | Visitor address | Login, contact and page views |
| `traceparent` | Trace context | Always |

The BFF never forwards other browser headers or cookies. It treats 401 as "clear the cookie and show sign-in", and maps field errors onto the form.

## Conventions

- JSON in `snake_case`. Dates are `YYYY-MM-DD`. Timestamps are RFC 3339 in UTC. Absent values are `null`, never omitted.
- Unknown request fields and query parameters are rejected with 422.
- `POST` creates or performs an action, `PUT` replaces all editable fields, `PATCH` changes a few, `DELETE` removes.
- `PUT` is used for forms, because they always submit every field. The last write wins, which is acceptable with one editor.
- A create returns 201 with the resource and a `Location` header. A delete returns 204.
- Public endpoints use slugs. Administrative ones use IDs.
- Service responses never contain `status`, draft content or administrative fields.

### Pagination, filtering and sorting

Paginated endpoints take `page` (from 1, default 1) and `page_size` (1 to 100, default 20) and return:

```json
{ "items": [], "page": 1, "page_size": 20, "total": 0 }
```

A page past the end returns 200 with no items. Offset pagination is suitable for these small, slowly changing collections. Collections that stay small return `{ "items": [] }`, marked "all" below.

Filters are exact matches combined with AND. An unknown filter value, such as a skill that does not exist, returns no items. Administrative lists accept `sort`, a single listed field with `-` for descending. Public lists have a fixed order. Every order ends with `id` so that pages are stable.

### Validation

- Length limits, allowed values and formats are those in the [data dictionary](database.md#data-dictionary).
- Strings are trimmed. Required strings must not be blank. Control characters other than tab and newline are rejected.
- `body_markdown` allows 100,000 characters. `description_markdown`, `home_intro_markdown`, `abstract` and `bibtex` allow 10,000. `about_markdown` allows 20,000.
- JSON bodies are limited to 1 MB.
- Links must be absolute `https` URLs without credentials.

### Errors

Errors use `application/problem+json` (RFC 9457):

```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 422,
  "code": "validation_error",
  "detail": "One or more fields are invalid.",
  "errors": [{ "field": "title", "code": "too_long", "message": "At most 160 characters." }]
}
```

Clients branch on `code`, never on text. `errors` appears only for validation. Framework validation errors are converted to this shape and never echo the submitted value.

| Status | Codes | Meaning |
| --- | --- | --- |
| 401 | `invalid_credentials`, `session_required`, `unauthenticated` | Login failed for any reason, the session is missing or expired, or a maintenance call has the wrong secret |
| 404 | `not_found` | Missing or, on public endpoints, not published |
| 409 | `slug_taken`, `name_taken`, `doi_taken`, `slug_locked`, `in_use` | Conflict with current state |
| 413 | `payload_too_large` | Body or file is too large |
| 415 | `unsupported_media_type` | Not an accepted image type, or a resume that is not a PDF |
| 422 | `validation_error`, `not_publishable`, `reauthentication_failed` | Invalid fields, incomplete for publication, or a wrong password or code when changing the password |
| 429 | `rate_limited` | Includes `Retry-After` in seconds |
| 500 | `internal_error` | Unexpected. No details. |
| 503 | `unavailable` | Database unreachable, connection pool exhausted, or password hashing or image processing at capacity. Includes `Retry-After` when retrying will help. |

401 never means the service identity failed: Vercel rejects such calls before they reach FastAPI, with a redirect or a page instead of a problem response. Any endpoint can return 422, 500 and 503, and any session endpoint 401. The tables below list only additional errors.

## Schemas

A name in *italics* is computed and is not a column. `?` marks a nullable field. Column names match the [data dictionary](database.md#data-dictionary).

### Shared

| Schema | Fields |
| --- | --- |
| `Image` | `id`, *url* (`/media/{id}`), `alt_text`, `width`, `height` |
| `Document` | `id`, *url* (`/media/{id}`) |
| `SkillRef` | `slug`, `name` |
| `TagRef` | `slug`, `name` |
| `ProfileLink` | *label* (1 to 60 characters), *url* (link, at most 2,048 characters) |

### Public

| Schema | Fields |
| --- | --- |
| `Profile` | `display_name`, `headline`, `roles` (`string[]`), `home_intro_markdown?`, `about_markdown?`, `location?`, `public_email?`, `links` (`ProfileLink[]`), `research` (objects with `title` and `status`), `updated_at`, *portrait?* (`Image`), *resume?* (`Document`) |
| `ProjectSummary` | `slug`, `title`, `summary`, `area?`, `role?`, `repository_url?`, `demo_url?`, `started_on?`, `ended_on?`, `is_featured`, `published_at`, *cover?* (`Image`), *skills* (`SkillRef[]`) |
| `ProjectDetail` | `ProjectSummary` and `body_markdown?`, `updated_at` |
| `SkillGroup` | *category* (name), *skills* (`SkillRef[]`) |
| `Publication` | `id`, `title`, `authors`, `publication_type`, `venue?`, `publication_year`, `publication_month?`, `abstract?`, `doi?`, `url?`, `pdf_url?`, `code_url?`, `bibtex?`, `is_featured` |
| `Experience` | `id`, `organization`, `organization_url?`, `role`, `employment_type`, `location?`, `started_on`, `ended_on?`, `description_markdown?`, *events* (`ExperienceEvent[]`, in the owner's order) |
| `ExperienceEvent` | `title`, `format`, `venue?`, `started_on?`, `ended_on?`, `description_markdown?`, *photos* (`Image[]`) |
| `Education` | `id`, `institution`, `institution_url?`, `qualification`, `field_of_study?`, `location?`, `grade?`, `started_on`, `ended_on?`, `description_markdown?` |
| `PostSummary` | `slug`, `title`, `summary`, `published_at`, `updated_at`, *cover?* (`Image`), *tags* (`TagRef[]`) |
| `PostDetail` | `PostSummary` and `body_markdown` |
| `TagCount` | `slug`, `name`, *post_count* (published posts) |

### Administration input

| Schema | Fields |
| --- | --- |
| `ProfileInput` | `display_name`, `headline`, `roles` (at most 5, each at most 40 characters), `home_intro_markdown?`, `about_markdown?`, `portrait_media_id?`, `location?`, `public_email?`, `resume_media_id?` (a PDF), `links` (at most 12 `ProfileLink`), `research` (at most 10, titles of at most 200 characters and statuses of at most 40) |
| `ProjectInput` | `slug`, `title`, `summary`, `body_markdown?`, `area?`, `role?`, `repository_url?`, `demo_url?`, `cover_media_id?`, `started_on?`, `ended_on?`, `is_featured`, `sort_order`, *skill_ids* (ordered, unique, at most 30) |
| `PublicationInput` | `title`, `authors` (1 to 100 names of at most 120 characters), `publication_type`, `venue?`, `publication_year`, `publication_month?`, `abstract?`, `doi?`, `url?`, `pdf_url?`, `code_url?`, `bibtex?`, `is_featured` |
| `ExperienceInput` | All `Experience` fields except `id` |
| `EducationInput` | All `Education` fields except `id` |
| `PostInput` | `slug`, `title`, `summary`, `body_markdown`, `cover_media_id?`, *tag_ids* (unique, at most 10) |
| `SkillInput` | `slug`, `name`, `category_id?`, `sort_order` |
| `SkillCategoryInput` | `name`, `sort_order` |
| `TagInput` | `slug`, `name` |

`status` and `published_at` are never input. They change only through the publish actions.

### Administration output

| Schema | Fields |
| --- | --- |
| `AdminProfile` | `ProfileInput` fields and `created_at`, `updated_at`, *portrait?* (`Image`) |
| `AdminProject`, `AdminPublication`, `AdminPost` | The matching input fields and `id`, `status`, `published_at?`, `created_at`, `updated_at`, plus *cover?* (`Image`) for projects and posts |
| `AdminProjectListItem`, `AdminPostListItem` | `id`, `slug`, `title`, `status`, `published_at?`, `updated_at`. Projects add `area`, `is_featured`, `sort_order` and *cover?* (`Image`), because the dashboard lists them by cover. |
| `SkillChoice` | `id`, `slug`, `name`, *category?* (its name) |
| `AdminExperience`, `AdminEducation`, `AdminSkill`, `AdminSkillCategory`, `AdminTag` | The matching input fields and `id`, `created_at`, `updated_at` |
| `MediaAsset` | `Image` fields, with null sizes for a PDF, and `content_type`, `byte_size`, `file_name?`, `used_by` (where it is used), `created_at`, `updated_at` |
| `ContactMessage` | `id`, `sender_name`, `sender_email`, `subject?`, `message`, `status`, `created_at`, `updated_at` |

## Public endpoints

Access level: **Service**.

| Method and path | Query | Success | Notes |
| --- | --- | --- | --- |
| `GET /profile` | | 200 `Profile` | 404 until the profile is first saved |
| `GET /projects` | `skill`, `featured`, paging | 200, page of `ProjectSummary` | Ordered by `sort_order`, then newest |
| `GET /projects/{slug}` | | 200 `ProjectDetail` | 404 |
| `GET /skills` | | 200, all `SkillGroup` | Skills without a category are excluded |
| `GET /publications` | `type`, `featured`, paging | 200, page of `Publication` | Newest year and month first. Unknown month sorts last within its year. |
| `GET /experiences` | | 200, all `Experience` | Current first, then latest start |
| `GET /education` | | 200, all `Education` | Current first, then latest start |
| `GET /posts` | `tag`, paging | 200, page of `PostSummary` | Newest first |
| `GET /posts/{slug}` | | 200 `PostDetail` | 404 |
| `GET /tags` | | 200, all `TagCount` | Only tags with published posts |
| `GET /media/{id}/content` | | 200, image or PDF bytes | 404. A PDF also gets `Content-Disposition: inline` with its stored file name. `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable`. Vercel's CDN caches only responses with `s-maxage`. |
| `POST /contact-messages` | | 204 | 429 |
| `POST /page-views` | | 204 | 429 |

**`POST /contact-messages`** takes `sender_name`, `sender_email`, `subject?`, `message` and *website*. `message` must be 10 to 5,000 characters. *website* is a honeypot hidden from people: if it is not empty, the API returns 204 and stores nothing. Email is checked for format only.

**`POST /page-views`** takes `path`, `source_type` (`direct`, `internal`, `search`, `linkedin`, `facebook`, `github`, `social` or `other`), `device` (`phone`, `tablet` or `computer`) and `country`, a two-letter code or `XX`. `X-Client-Agent` carries the browser's name, which only helps to [tell visitors apart for a day](../decisions/0021-counting-visitors.md). The path must be a known static page or the address of a published project. Otherwise the API returns 204 and records nothing, which prevents unlimited rows. The BFF derives the values from the request, discards the referrer and skips obvious bots and signed-in requests.

## Authentication endpoints

| Method and path | Access | Request | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /auth/login` | Service | `email`, *password*, *totp_code* | 200 *token*, `expires_at` | 401 `invalid_credentials`, 429 |
| `GET /auth/session` | Session | | 200 `email`, `expires_at` | |
| `POST /auth/logout` | Session | | 204 | |
| `PUT /auth/password` | Session | *current_password*, *new_password*, *totp_code* | 204 | 422 `reauthentication_failed`, or `validation_error` if the new password is unacceptable. 429 |

*totp_code* is exactly six digits. A malformed code is a 422. Every other login failure, including an unknown email, a wrong password, a wrong or reused code, and an [account-level delay](../security/security-architecture.md#account-level-throttling), returns the same 401. The 429 applies only to the per-address limit. A delay also makes `PUT /auth/password` return `reauthentication_failed`. There are no endpoints for registration, enrollment or recovery.

*token* is returned only to the BFF, which puts it in the cookie. It must never reach client-side code. The rules are in [security architecture](../security/security-architecture.md#authentication).

## Administration endpoints

Access level: **Session**. All paths begin with `/admin`.

### Content with draft states

`{type}` is `projects`, `publications` or `posts`.

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /admin/{type}` | 200, page | |
| `POST /admin/{type}` | 201, created as a draft | 409 `slug_taken` or `doi_taken` |
| `GET /admin/{type}/{id}` | 200 | 404 |
| `PUT /admin/{type}/{id}` | 200 | 404, 409 `slug_taken`, `doi_taken` or `slug_locked` |
| `DELETE /admin/{type}/{id}` | 204 | 404 |
| `POST /admin/{type}/{id}/publish` | 200 | 404, 422 `not_publishable` |
| `POST /admin/{type}/{id}/unpublish` | 200 | 404 |

- Projects are few and shown together, so their list is not paged, filtered or sorted: `items` holds all of them in public order.
- Other lists filter by `status`. Sort: `updated_at` (default, descending), `title`, `published_at`.
- Lists return the `ListItem` schema for projects and posts, and `AdminPublication` for publications.
- Publish and unpublish are idempotent.
- At most three projects are featured, drafts included, because the home page has three places. A fourth is refused with 409 `home_page_full`.
- `not_publishable` applies to a post with a blank body. An edit that would blank the body of a published post returns the same error.
- An ID in `skill_ids`, `tag_ids` or `cover_media_id` that does not exist is a 422 field error.

### Home and About

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /admin/profile` | | 200 `AdminProfile` | 404 until first saved, when the dashboard shows an empty form |
| `PUT /admin/profile` | `ProfileInput` | 200 `AdminProfile` | An unknown `portrait_media_id`, or a `resume_media_id` that is not a PDF, is a 422 field error |

`PUT` creates the profile if it does not exist. There is no delete.

`/admin/profile` is planned. Until then, the dashboard edits two parts of a profile that the import created:

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /admin/about` | | 200: `about_markdown` | 404 before the first import |
| `PUT /admin/about` | `about_markdown` | 200, as saved | 404 |
| `GET /admin/research` | | 200: *items*, each with `title` and `status` | 404 before the first import |
| `PUT /admin/research` | *items*, in display order | 200, as saved | 404 |

### Simple collections

`{type}` is `experiences`, `education` or `tags`.

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /admin/{type}` | 200, all, in display order | |
| `POST /admin/{type}` | 201 | 409 `name_taken` or `slug_taken` |
| `GET /admin/{type}/{id}` | 200 | 404 |
| `PUT /admin/{type}/{id}` | 200 | 404, 409 `name_taken` or `slug_taken` |
| `DELETE /admin/{type}/{id}` | 204 | 404 |

Experiences are built, the others are planned. An experience is saved with all of its events, and names photos with `photo_ids`.

### Skills

Skills and their groups are arranged together, so they are saved together:

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /admin/skills` | | 200, `SkillChoice` items for the project editor | |
| `GET /admin/skill-board` | | 200 `AdminSkillBoard` | |
| `PUT /admin/skill-board` | `SkillBoardInput`: every group and skill, in display order | 200 `AdminSkillBoard` | 409 `in_use` if a project uses a skill that was left out. An unknown ID or a repeated name is a 422 |

- An entry without an ID is new. A stored one that is left out is deleted.
- *unlisted* holds skills that projects can use but the skills section leaves out.

Experience and education have no name or slug conflicts. The slug of a tag may change at any time, since it only appears in filters.

### Media

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /admin/media` | paging, newest first | 200, page of `MediaAsset` | |
| `POST /admin/media` | multipart: *file*, `alt_text?` | 201, `Image` fields | 413, 415, 422, 503 while another image is processed |
| `PATCH /admin/media/{id}` | `alt_text` | 200 `MediaAsset` | 404 |
| `DELETE /admin/media/{id}` | | 204 | 404, 409 `in_use` |

Uploading a file that is already stored returns the existing image with the new `alt_text`. Files are JPEG, PNG or WebP, up to 4 MB and 40 megapixels. See [file uploads](../security/security-architecture.md#file-uploads).

### Messages

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `GET /admin/contact-messages` | filter `status`, paging, newest first | 200, page of `ContactMessage` | |
| `GET /admin/contact-messages/{id}` | | 200 `ContactMessage` | 404 |
| `PATCH /admin/contact-messages/{id}` | `status` | 200 `ContactMessage` | 404 |
| `DELETE /admin/contact-messages/{id}` | | 204 | 404 |

A `GET` does not change state. The dashboard marks a message as read with a separate `PATCH`.

### Overview and analytics

| Method and path | Query | Success |
| --- | --- | --- |
| `GET /admin/visits` | *days*: 7, 30 (default) or 365 | 200: `visitors`, `visitors_before`, `views`, `counting_since`, `by_day` (`date`, `visitors`, `views`), `pages` (`path`, `title`, `views`), `sources`, `countries` and `devices` (each `name`, `count`) |
| `GET /admin/system` | | 200: `database_ms`, `database_bytes`, `media_bytes`, `last_maintenance_at`, `last_export_at`, and `events` and `alerts` (each `event_type`, `details`, `created_at`) |

- Days are in UTC and include today. Days without visitors are included with zero.
- `visitors_before` is null until the whole period before was counted.
- `pages` and `countries` hold the top five. `sources` leaves out moves between the site's own pages.
- `alerts` holds the last three suspicious sign-ins of the past week ([ADR-0020](../decisions/0020-alerts-without-new-services.md)). `events` holds the newest five of the rest, without the daily cleanup. Address hashes are never returned.

## Health endpoints

`/health/live` and `/health/ready` sit outside `/api/v1`. They need no session and return only a status. See [backend architecture](backend-architecture.md#api-conventions).

## Maintenance endpoint

`GET /internal/maintenance`, outside `/api/v1`, removes expired rows and returns 204. It requires `Authorization: Bearer <CRON_SECRET>`, compared in constant time, and answers 401 otherwise. Only Vercel cron calls it, which can send only `GET`. It takes no input and is safe to repeat.

## BFF routes

Browser-facing addresses belong to the frontend. Most mutations are Server Actions. The exceptions are Route Handlers:

| Route | Purpose |
| --- | --- |
| `GET /media/{id}` | Streams an image or the resume from the API and keeps its cache headers and file name |
| `POST /api/page-views` | Receives the page view beacon |
| `POST /api/admin/media` | Receives image uploads, which exceed the default Server Action limit |
| `GET /feed.xml` | RSS feed |
