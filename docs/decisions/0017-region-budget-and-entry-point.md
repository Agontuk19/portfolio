# ADR-0017: Region, budget and production entry point

- **Status:** Superseded by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

Resolved under the owner's instruction to settle the remaining architectural decisions. No cost arises until the owner applies the Terraform in Phase 2 and Phase 7.

## Context

Three questions were open: where to run, how much to spend, and how a custom domain reaches Cloud Run. Domain mapping is excluded, because Google describes it as a preview feature that is not production-ready.

## Decision

- **Region:** `us-central1` for every regional resource. It is a single Terraform variable until Phase 2 provisions the database, and costly to change afterwards.
- **Budget alert:** 25 USD a month from Phase 2, raised to 50 USD when the load balancer is added.
- **Entry point, Phases 2 to 6:** the HTTPS address provided by Cloud Run.
- **Entry point, from Phase 7:** a global external Application Load Balancer with a Google-managed certificate. `web` then accepts traffic only from the load balancer.
- Cloud CDN and Cloud Armor are not enabled. Each would need evidence of a need.

## Alternatives considered

- **Region close to a particular audience:** better latency for that audience. No audience data exists, and `us-central1` is among the lowest-cost regions. The owner should override this before Phase 2 if most visitors are expected elsewhere.
- **Firebase Hosting in front of Cloud Run:** nearly free, with a CDN. It adds a service, requires `web` to stay publicly reachable at its own address, and forwards only a cookie named `__session`, which would give up the `__Host-` protection of the session cookie.
- **Launching without a custom domain:** free, and always available as a fallback.

## Consequences

- The forwarding rules add about 18 USD a month, plus small traffic charges. This is roughly the same as all other costs together, and starts only at launch.
- Closing the direct address also means GitHub can no longer test a `web` revision before it takes traffic. [Infrastructure](../architecture/infrastructure.md#cicd) describes the checks used instead.
- The client address header gains entries added by the load balancer, so the trusted proxy setting changes in Phase 7.
- The owner needs to register a domain before Phase 7.
