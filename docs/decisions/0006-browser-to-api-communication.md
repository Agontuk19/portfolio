# ADR-0006: Browser reaches the API through Next.js

- **Status:** Accepted; amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

## Context

The frontend and backend are separate Cloud Run services. Browsers could call the API directly or only through the Next.js server. The choice affects CORS, cookies, public exposure and rate limiting.

## Decision

Next.js is the Backend-for-Frontend (BFF). Browsers talk only to Next.js. Server Components, Server Actions and Route Handlers call FastAPI.

FastAPI is not publicly accessible. Two independent controls enforce this:

1. **Network:** the `api` service accepts internal ingress only.
2. **Identity:** it requires IAM authentication, and only the `web` service account may invoke it.

`web` obtains an identity token from the metadata server and sends it in `X-Serverless-Authorization`. This leaves `Authorization` free for the administrator's session token. IAM identifies the calling service. FastAPI still authorizes the administrator itself.

Any endpoint that must become public requires a new ADR.

## Alternatives considered

- **Public API called by browsers:** one less hop and usable by other clients, but needs CORS, cross-origin credentials and protection for a second public surface.
- **One domain with path routing through a load balancer:** same origin without the hop, but still exposes the API.
- **IAM without internal ingress:** simpler networking, but the endpoint stays reachable from the internet and relies on one control.

## Consequences

- One public surface, no CORS and first-party cookies.
- Next.js stays a thin caller. Business logic in a Server Action violates the architecture.
- An added hop, and possibly a second cold start.
- `web` needs VPC egress. See [ADR-0011](0011-low-cost-private-deployment.md).
- The backend sees `web` as its client, so `web` passes the visitor address in a dedicated header that FastAPI trusts only because no other caller can reach it.
- CI cannot reach the API directly. Deployment checks use startup probes and the public site.
