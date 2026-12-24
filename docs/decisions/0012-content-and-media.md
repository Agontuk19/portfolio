# ADR-0012: Markdown content and proxied media

- **Status:** Accepted, except "static copy", superseded by [ADR-0015](0015-editable-home-and-about.md); amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

Resolved under the owner's instruction to finalize the specification, and confirmed by the owner on review.

## Context

Case studies and articles need rich text, code and images. The format and the way images are uploaded and served affect the schema, the API and the XSS exposure.

## Decision

- **Format:** long text is stored as Markdown (CommonMark with GitHub tables, strikethrough and task lists). Raw HTML is not supported and is never rendered.
- **Rendering:** Next.js renders Markdown on the server. PostgreSQL stores only the source.
- **Uploads:** the browser posts an image to Next.js, which forwards it to FastAPI. FastAPI verifies it, re-encodes it as WebP without metadata and stores it in a private bucket.
- **Serving:** Next.js serves images at `/media/{id}`, reading them through FastAPI. The content behind an ID never changes, so responses are cached for a year.
- **Static copy:** Home introduction, About text and public contact links live in the frontend source. They change rarely and do not justify a table and an admin screen.

## Alternatives considered

- **Rich text editor storing HTML or JSON:** easier formatting, but a large client dependency and a larger XSS surface.
- **MDX:** executes code, which is unsafe for content stored in a database.
- **Signed URLs directly to Cloud Storage:** better for large files. It needs bucket CORS and a second verification step. Images are limited to 5 MB, so the proxy is simpler.
- **Public bucket:** cheaper to serve, but adds a public resource, another image origin and an environment-specific address in the build.

## Consequences

- Images share the site's origin, so the Content Security Policy stays strict and no bucket is public.
- Image traffic passes through Cloud Run. Browser caching keeps this small. A CDN would remove it.
- Changing About text requires a deployment.
- Rendering and image processing need libraries: [ADR-0013](0013-supporting-libraries.md).
