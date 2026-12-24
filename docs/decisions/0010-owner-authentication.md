# ADR-0010: Owner authentication with server-managed sessions

- **Status:** Accepted, amended by [ADR-0014](0014-totp-second-factor.md), which adds a second factor
- **Date:** 2026-12-23

## Context

One person, the owner, administers the site. There is no registration. The owner specified server-managed sessions, HttpOnly cookies and no unnecessary authentication complexity.

## Decision

- One administrator account with an email address and password, enforced by the database.
- Passwords are hashed with **Argon2id**.
- Login creates an opaque random session token. PostgreSQL stores only its SHA-256 hash.
- Next.js holds the token in an HttpOnly cookie. FastAPI receives it from Next.js as a bearer token and validates it on every administrative request.
- Sessions expire after 60 minutes idle and 12 hours in total. Logout deletes the session.
- The account is created, and a forgotten password reset, by running an administrative job. There is no email recovery flow.

The complete lifecycle is in [security architecture](../security/security-architecture.md#authentication).

## Alternatives considered

- **External OpenID Connect provider:** brings multi-factor authentication and no stored password. It adds a vendor, a callback flow and account mapping for one user. It remains the best upgrade path.
- **Signed stateless tokens (JWT):** no session lookup, but revocation needs server state anyway.
- **Identity-Aware Proxy:** strong, but works best with a load balancer the initial deployment does not have.

## Consequences

- Few moving parts, and sessions can be revoked immediately.
- Each administrative request costs one indexed lookup.
- We are responsible for password handling, so the parameters and throttling in the security architecture are mandatory.
- **Accepted risk:** a password alone protects the dashboard. This was resolved by [ADR-0014](0014-totp-second-factor.md) before any implementation.
