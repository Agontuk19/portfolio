# ADR-0011: Low-cost private deployment

- **Status:** Accepted, extended by [ADR-0017](0017-region-budget-and-entry-point.md)
- **Date:** 2026-12-23

Resolved under the owner's instruction to settle the infrastructure questions with an affordable initial deployment, and confirmed by the owner on review.

## Context

[ADR-0005](0005-google-cloud-with-terraform.md) chose the services. Networking, sizing and environments were left open. The API and database must be private, and fixed cost must stay low.

## Decision

- **Network:** one VPC with one subnet, used through Cloud Run Direct VPC egress. `web` sends all egress through it, with Private Google Access enabled, so that it can reach the internal-only `api`. `api` sends only private ranges through it.
- **Database:** Cloud SQL has a private address only.
- **No fixed-cost network components initially:** no load balancer, Cloud NAT, VPC connector or Cloud Armor.
- **Compute:** both services scale from zero to two instances.
- **Database size:** the smallest shared-core tier, in one zone.
- **Environments:** production is always available. Staging uses the same Terraform in its own project, and its database is stopped when unused.
- **Domain:** the initial deployment uses the HTTPS address Cloud Run provides. [ADR-0017](0017-region-budget-and-entry-point.md) covers the production domain.

## Alternatives considered

- **Cloud SQL public address with the built-in connector:** no VPC needed for the database. The VPC is needed for the private API anyway, so a private address adds little work and removes public exposure.
- **Cloud Run domain mapping:** free, but Google documents it as a preview feature that is not production-ready.
- **Always-warm instances:** removes cold starts at a recurring cost. It is a single setting to change if measurements justify it.
- **Permanent staging:** convenient, but nearly doubles the fixed cost.

## Consequences

- The database is the only significant fixed cost.
- The first visit after a quiet period is slower, because two services may start.
- Shared-core databases have no Cloud SQL SLA, and Google positions them for development and testing. This is an accepted trade-off for a personal site, with [upgrade triggers](../architecture/infrastructure.md#cost) defined.
- `web` has no route to the public internet, which also limits what a compromised frontend can do. A future feature that needs one must revisit this.
