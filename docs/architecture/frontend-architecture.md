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
│   └── lib/
│       ├── api/            Server-only backend client and generated types
│       ├── auth/           Server-only session cookie and origin checks
│       └── ...             Small framework-independent helpers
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
- **Data is cached, not pages.** Public backend reads are cached for a day. Every change in the dashboard revalidates the affected data at once, which meets the five-minute publishing requirement. The long duration lets the [database sleep](infrastructure.md#staying-within-the-compute-allowance).
- Administrative reads and anything using a session are never cached.
- State the caching behavior of every read. Do not rely on framework defaults, which have changed between major versions.
- **The build must succeed with no backend available.** Do not fetch from the API in `generateStaticParams` or at module level.
- Revalidation is therefore required for correctness, not a convenience. A test covers it for every kind of content. Confirm in Phase 3, with the first cached read, that Vercel applies it to all instances, and whether cached data survives a release.
- Leave Cache Components and partial prerendering disabled. They are incompatible with the nonce.
- Images from `/media/` are immutable and cached for a year by browsers and Vercel's CDN.

## Content

- Markdown is rendered in Server Components by one shared component, following [ADR-0012](../decisions/0012-content-and-media.md). The dashboard preview uses the same component.
- Home, About, page metadata and contact links read the profile through the API ([ADR-0015](../decisions/0015-editable-home-and-about.md)). If it is missing or unavailable, metadata falls back to a generic site title. Do not duplicate this content in code.
- Analytics charts are server-rendered SVG with an accessible table of the same data.

## Dashboard

- Every page, Server Action and administrative Route Handler verifies the session through `lib/auth`. A layout check alone is not enough, because layouts do not always run again on navigation.
- Sign-in is one form with email, password and one-time code. The code field uses `autocomplete="one-time-code"` and a numeric keyboard, and password managers must work.
- A 401 from the backend clears the cookie and leads to sign-in, without discarding form input.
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

Size images explicitly, use `next/image` and `next/font`, and justify any dependency that adds client JavaScript.

## SEO

Each public page has a unique title, description, canonical URL, social metadata and suitable structured data. The site provides a sitemap, robots file and RSS feed, generated at request time. Non-production environments and the dashboard are not indexable.

## Errors

Provide error, not-found and loading states at the route level. A failure in secondary content should not take down the page. Never show raw backend errors to visitors.
