# ADR-0005: Google Cloud managed with Terraform

- **Status:** Superseded by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

## Context

The system needs managed hosting for two containers and PostgreSQL, with reproducible configuration and little operational work.

## Decision

Use Cloud Run, Cloud SQL, Cloud Storage, Artifact Registry, Secret Manager, Cloud Logging and Cloud Monitoring. Define infrastructure in Terraform. Build with Docker and deliver with GitHub Actions.

## Alternatives considered

- **Kubernetes:** far more operational work than two services justify.
- **Specialized frontend host plus separate backend host:** simpler for Next.js, but splits operations and identity across providers.
- **Manual console setup:** cannot be reviewed or reproduced.

## Consequences

- Compute can scale to zero, with cold starts as the cost. Cloud SQL bills continuously.
- Instances are stateless, which affects caching, rate limiting and background work.
- Scaling must be bounded to protect database connections.
- The approved list has no domain, CDN or edge protection component. [ADR-0017](0017-region-budget-and-entry-point.md) resolves this. [ADR-0016](0016-public-repository.md) adds Cloud Scheduler.
