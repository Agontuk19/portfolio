# Frontend Architecture

Next.js App Router, strict TypeScript, Tailwind CSS and shadcn/ui. Rationale: [ADR-0003](../decisions/0003-frontend-stack.md).

## Role

The frontend is a presentation layer and the Backend-for-Frontend: the only service browsers can reach. It renders data from the backend and collects input. Business rules, authorization decisions and authoritative validation belong to the backend, even when the frontend repeats a check for usability.

## Structure

```text
apps/web/
├── src/
│   ├── app/
│   │   ├── (public)/       Public website
│   │   ├── admin/          Dashboard and sign-in
│   │   ├── api/            Route Handlers for beacons and uploads
│   │   └── media/          Image proxy
│   ├── features/
│   │   └── <feature>/      Components, data access and types for one capability
│   ├── components/
│   │   ├── ui/             shadcn/ui components
│   │   └── ...             Shared components without feature knowledge
│   ├── lib/
│   │   ├── api/            Server-only backend client, read cache and generated types
│   │   ├── auth/           Server-only session cookie and origin checks
│   │   ├── github/         Server-only GitHub contributions (ADR-0019)
│   │   ├── security/       Content Security Policy and other response headers
│   │   └── ...             Small framework-independent helpers
│   └── proxy.ts            Gives each page its nonce
└── tests/
    └── e2e/                Playwright
```

Dependencies point one way: `app` → `features` → `components` and `lib`.

- Files in `app/` stay thin: load data, compose features, set metadata.
- A feature never imports another feature. Compose them in `app/`, or move shared code down.
- `components/` and `lib/` never import from `features/` or `app/`.
- Avoid barrel files. They hide cycles and can pull server code into client bundles.
- ESLint enforces these rules with its built-in `no-restricted-imports`.

## Server and client components

- Use Server Components by default.
- Add `"use client"` only for state, effects, event handlers or browser APIs, and place it as low in the tree as possible.
- Props passed to a Client Component reach the browser. Pass only the fields it renders.
- Mark modules that hold credentials or call the backend as server-only.

## Data access

- All backend calls go through `lib/api`. Components do not build URLs or call `fetch` on the backend directly.
- The client refuses redirects, because Vercel [answers a rejected call](infrastructure.md#access-to-api) with one.
- The client proves its [identity](infrastructure.md#access-to-api) to a protected API.
- The client sets a timeout, retries a read once after a failed connection, forwards trace context and turns problem responses into typed errors.
- Request and response types come from the generated file, never from hand-written copies ([ADR-0008](../decisions/0008-generated-api-types.md)).
- Mutations use Server Actions. The few Route Handlers are listed in the [API contract](api-contract.md#bff-routes).
- Treat every Server Action and Route Handler as a public endpoint. Being unlinked is not protection. Administrative ones check the session first.
- Next.js never connects to PostgreSQL.

## Rendering and caching

- **Pages render at request time.** The Content Security Policy needs a new nonce for each response, which rules out prerendered pages. Opt in explicitly with `connection()`.
- **Data is cached, not pages.** Public backend reads are cached for a day with `unstable_cache` in `lib/api/cache`, under a key built from the address. `fetch` caching is not used for them: its key includes request headers, and the identity token in them is replaced regularly. Failures are not cached, so a failed read is retried on the next visit. Every change in the dashboard revalidates the affected data at once, which meets the five-minute publishing requirement. The long duration lets the [database sleep](infrastructure.md#staying-within-the-compute-allowance).
- Administrative reads and anything using a session are never cached.
- State the caching behavior of every read. Do not rely on framework defaults, which have changed between major versions.
- **The build must succeed with no backend available.** Do not fetch from the API in `generateStaticParams` or at module level.
- Revalidation is therefore required for correctness, not a convenience. The dashboard adds it, with a test for every kind of content. Confirm in Phase 4 that Vercel applies it to all instances. Until the dashboard does it, the owner [clears the cache](../runbooks/hosting-setup.md#clearing-the-website-cache) after an import.
- Leave Cache Components and partial prerendering disabled. They are incompatible with the nonce.
- Images from `/media/` are immutable and cached for a year by browsers and Vercel's CDN, which caches a function's response only when `Cache-Control` has `s-maxage`.
- Cache keys begin with the release, because entries outlive a deployment and a new version must never read data shaped for an older one. Each deployment therefore wakes the database once.
- The cache outlives the server process. End-to-end tests clear it before each run, because they recreate their database.

## Content

- Markdown is rendered in Server Components by one shared component, following [ADR-0012](../decisions/0012-content-and-media.md). The dashboard preview uses the same component.
- Home, About, page metadata and contact links read the profile through the API ([ADR-0015](../decisions/0015-editable-home-and-about.md)). If it is missing or unavailable, metadata falls back to a generic site title. Do not duplicate this content in code.
- Charts are SVG without a library, also rendered on the server. The visitor chart is a slider for the keyboard and screen readers, which reads out each day. Other charts write their numbers beside the marks.

## Dashboard

- Every page, Server Action and administrative Route Handler verifies the session through `lib/auth`. A layout check alone is not enough, because layouts do not always run again on navigation.
- Sign-in is one form with email, password and one-time code. The code field uses `autocomplete="one-time-code"` and a numeric keyboard, and password managers must work.
- Without a valid session, a page leads to sign-in. A save or upload says that the session ended and keeps what was written, so the owner can sign in again in another tab.
- Project covers are shown whole. Before one is uploaded, the browser alone shows what project cards would cut off. The content security policy allows `data:` images for this, not `blob:`.
- The dashboard moves with purpose: `components/liquid-edge.tsx` leans a curve towards what is in use, and view transitions carry a cover between the gallery and the editor. Both are decorative, and still for visitors who prefer reduced motion.
- Every editor previews with the components of the public pages, so the preview cannot drift from them. A preview is made smaller with `components/desk/scaled`, not with CSS `zoom`, which Safari applies differently.
- The paragraphs of About, the skill groups and the research cards each have a drawing, so their number is fixed in the code. The dashboard changes their words, not how many there are, and never leaves one empty.
- Skills, projects, roles and events can grow without limit in the layout: long words break, card texts are cut after some lines, long lists scroll, and the home page shows at most three roles.
- Editors share `components/desk`: form fields, the draft with its unsaved changes, and the layouts with a preview. Leaving with unsaved changes asks first.
- Interface controls come from shadcn/ui. Forms use native form behavior and show field errors returned by the backend.

## State

Prefer the first option that works:

1. Server data rendered by Server Components.
2. URL parameters for filters, tabs and pagination.
3. Local component state.
4. React context for genuinely cross-cutting interface state.

A global state or client data-fetching library requires an ADR.

## Styling and components

- Define design tokens as CSS variables and use them through Tailwind. Do not hard-code colors in components.
- shadcn/ui components are source code we own. Add only those in use, and review them like any other code.
- Keep `components/ui` close to upstream. Put product-specific behavior in a wrapper.
- Extract a component when a pattern repeats with the same meaning, not merely the same classes.
- One typeface, Figtree, self-hosted through `next/font`, for all text and headings. The name in the header is the owner's signature, drawn as an SVG.
- Motion is restrained: one staggered entrance, a signature in the header that writes itself once per visit, a phone menu that unfolds from the header, a role line that decodes each new role from code-like glyphs, slow ambient movement of the hero's shapes and portrait, a little pointer and scroll parallax on screens 1,024 pixels and wider, a line that carries the hero's curve into About as the page scrolls, an opening paragraph that fills with ink as it is read, small looping drawings in About, a wave that passes through the seats of a lecture hall in Experience, curves that rise with the scroll at every change of ground from About to the footer, a second line that runs from Projects through Research to the skills, cards that rise the last stretch into place, project pictures that answer the mouse, project cards that glide to their new places when an area is chosen, and transitions that answer hover or focus. Keyframes live in `globals.css`. Everything holds still under `prefers-reduced-motion`.
- The header is sticky and has no background at the top of a page, so the home page's hero runs behind it; once the visitor scrolls it becomes a floating bar. `--header-h` holds its height.

## Configuration

- Validate environment variables in one server-side module at startup.
- `NEXT_PUBLIC_` values are inlined at build time and visible to everyone. Never put a secret or an environment-specific value in one: values that vary belong in server-side configuration.

## Accessibility

The target is WCAG 2.2 level AA:

- Semantic HTML first, ARIA only where HTML falls short.
- Every interaction works by keyboard, with visible focus.
- Text and controls meet contrast requirements in every theme.
- Images have suitable alternative text. Form errors are associated with their fields.
- Respect `prefers-reduced-motion`.

## Performance

Public pages target the "good" Core Web Vitals thresholds at the 75th percentile:

| Metric | Target |
| --- | --- |
| Largest Contentful Paint | ≤ 2.5 s |
| Interaction to Next Paint | ≤ 200 ms |
| Cumulative Layout Shift | ≤ 0.1 |

Size images explicitly, use `next/image` and `next/font`. Next.js's image resizer is switched off, because images are stored in the sizes they are shown in and strangers could use it to spend the free allowance. Vercel's own resizer ignores that setting and still answers for the site's own images, in a fixed set of sizes. Justify any dependency that adds client JavaScript.

## SEO

Each public page has a unique title, description, canonical URL, social metadata and suitable structured data. The site provides a sitemap and robots file, generated at request time. An RSS feed is planned with the blog. Non-production environments and the dashboard are not indexable.

- Every page starts as `noindex`. The layout of the public pages lifts it, and only where `readSiteUrl` finds the live site's address in `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL`. The address follows the project's domain, so connecting one needs no change here.
- The description of the home page is `home_intro_markdown` from the profile, led by the name. The headline stands in when it is empty.
- The home page describes the owner as a schema.org `Person`, with their accounts under `sameAs`. This is what tells them apart from others with the same name. A project page credits the project to that person.
- A name of three or more words is also given without its first word, as the shorter name people search for.
- Documents, such as the résumé, are served with `X-Robots-Tag: noindex`. They are found through the site, not beside it.
- The robots file does not close the dashboard. That would stop search engines from reading its `noindex`, and point others to it.
- The sitemap fails when the projects cannot be read, because a shorter one would drop them from search results.

## Errors

Provide error and not-found states at the route level. A failure in secondary content should not take down the page. Never show raw backend errors to visitors.

## Loading

- The dashboard uses `loading.tsx`, which shows only after 0.3 seconds. The menu stays in place.
- Public pages must not use `loading.tsx`. It would hide the content from visitors without JavaScript and answer missing pages with 200 instead of 404.
- Instead, `LoadingScreen` covers a complete page while it opens and the signature is written, which takes about 2 seconds, and at most 4. A press or a key opens it at once. It returns when a click takes longer than 0.4 seconds. It is not shown without JavaScript, and styles remove it after 6 seconds if the scripts never arrive.

## Shared links

- `opengraph-image.tsx` draws the cover that messengers and social networks show beside a link. It serves every page, while the title and description follow the page.
- The name and headline come from the profile, so the cover needs no change when they do. It shows the headline up to its first punctuation mark. Copies are kept for up to a day, and other services keep theirs for longer.
- `src/assets` holds the two weights of Figtree that the cover needs, because the image renderer cannot read the files of `next/font`. Figtree is under the SIL Open Font License.
- On Vercel, the address of the cover comes from the project's production domain.
