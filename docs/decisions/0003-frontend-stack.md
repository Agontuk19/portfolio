# ADR-0003: Frontend stack

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

A public portfolio needs fast first loads, good SEO, accessible components and a distinctive design that stays maintainable.

## Decision

Use Next.js with the App Router, TypeScript in strict mode, Tailwind CSS and shadcn/ui. Use pnpm, ESLint and Prettier for tooling, and Vitest and Playwright for tests.

## Alternatives considered

- **Client-rendered React application:** weaker first load and SEO.
- **Astro:** a strong fit for static content, but less suited to interactive or authenticated areas.
- **Packaged component library:** faster to start, harder to give a distinct identity. shadcn/ui code is ours to change.

## Consequences

- Server Components reduce client JavaScript but require care at the server and client boundary.
- We maintain the shadcn/ui code we copy in, and its underlying dependencies.
- Self-hosting on Cloud Run means handling caching that a specialized host would manage. See [frontend architecture](../architecture/frontend-architecture.md#rendering-and-caching).
