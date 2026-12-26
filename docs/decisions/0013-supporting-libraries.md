# ADR-0013: Supporting libraries

- **Status:** Accepted; amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

## Context

The specification needs capabilities the approved stack does not provide. [CLAUDE.md](../../CLAUDE.md#8-dependencies) requires the owner's approval for them. They are grouped here so that they can be decided together.

## Decision

### Testing and quality

The owner approved this complete set:

| Tool | Use |
| --- | --- |
| pytest | Backend tests |
| HTTPX2 | Client for in-process API tests |
| pytest-cov | Backend coverage reports |
| Vitest | Frontend unit and component tests |
| React Testing Library | Client component tests |
| Playwright | End-to-end tests |
| Ruff, mypy, import-linter | Backend style, types and boundaries |

The owner replaced HTTPX with **HTTPX2** on 2026-12-25, because the test client in FastAPI and Starlette deprecates HTTPX.

React Testing Library needs a DOM in Vitest, so **jsdom** is a required companion. The optional `user-event` and `jest-dom` packages were in the proposal but not in the approved set, so they are not used. Interactions that need realistic input belong in Playwright.

### Application

| Library | Scope | Needed for | Phase |
| --- | --- | --- | --- |
| react-markdown, remark-gfm | web, server-side | Rendering Markdown safely. Raw HTML is ignored by default. | 3 |
| argon2-cffi | api | Argon2id password hashing | 4 |
| pyotp | api | TOTP codes, required by [ADR-0014](0014-totp-second-factor.md). It creates the secret, the enrollment address and codes. It does not prevent reuse, which the application must do. | 4 |
| vercel-blob | api | Media storage. It replaced google-cloud-storage under [ADR-0018](0018-free-hosting.md). | 3 |
| Pillow | api | Verifying and re-encoding images | 3 |
| cryptography | api, development only | Encrypting the owner's exports, added by [ADR-0022](0022-encrypted-exports.md). Never deployed. | 4 |
| Shiki | web, server-side | Syntax highlighting without client JavaScript | 5 |

Required companions of approved tools need no separate approval: Uvicorn, pydantic-settings, python-multipart, and what shadcn/ui components depend on.

Media storage and Pillow moved from Phase 4 to 3 on 2026-12-25, because the content import in Phase 3 stores the portrait.

Deliberately **not** added: a form library, a global state library, a client data-fetching library, a chart library, an authentication framework and a rate limiting library. Native forms with Server Actions, PostgreSQL and small server-rendered SVG charts are enough.

## Alternatives considered

- **Custom Markdown rendering, password hashing or TOTP:** a security risk with no benefit.
- **Python standard library for TOTP:** about 15 lines, and viable, but we would own security code that a small maintained library already provides.
- **bcrypt:** OWASP recommends it only for legacy systems where Argon2 and scrypt are unavailable.
- **Storing images unprocessed:** avoids Pillow, but keeps metadata and trusts the uploaded bytes.

## Consequences

- Pillow and Argon2 are native packages, which matters for the container base image.
- Pillow parses untrusted files, so it must be updated promptly. Only the authenticated owner can reach it.
- If a library is rejected, the feature that needs it must be redesigned before its phase.
