# ADR-0015: Editable Home and About content

- **Status:** Accepted
- **Date:** 2026-12-23

Supersedes the "static copy" point of [ADR-0012](0012-content-and-media.md). The rest of that decision stays in force.

## Context

ADR-0012 placed the Home introduction, About text and contact links in the frontend source, so changing them needed a deployment. The owner requires ordinary content changes to be possible from the dashboard.

## Decision

- Store this content in one `site_profile` row, owned by the `portfolio` module and edited on one dashboard screen.
- Use fixed fields for known content, Markdown for the two long texts and an ordered list for links.
- Changes go live when saved, as for experience and education. The editor offers a preview, but there is no draft state.
- Featured projects and publications on Home are still chosen on those items. Page structure, navigation and headings remain in code.

## Alternatives considered

- **General page builder or content blocks:** flexible, but far beyond two pages with a known layout.
- **Key and value settings table:** avoids schema changes, but loses types and constraints.
- **Separate tables for Home, About and links:** three tables for content that is edited together and never queried separately.

## Consequences

- One more table, one public endpoint and two administrative endpoints.
- The owner's name and headline have one source, used for page metadata too.
- The site must behave sensibly before the profile is first saved.
- A new kind of section still requires a schema change and a deployment.
