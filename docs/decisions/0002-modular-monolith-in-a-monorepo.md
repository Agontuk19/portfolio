# ADR-0002: Modular monolith in a monorepo

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The project needs clear boundaries and separate frontend and backend releases, with little operational overhead for a very small team.

## Decision

- Keep all code, infrastructure and documentation in one repository.
- Build the backend as one deployable, divided into modules with explicit public interfaces.
- Deploy the frontend and backend separately, linked only by a versioned HTTP contract.
- Place applications in `apps/web` and `apps/api`, and infrastructure in `infra/terraform`.

## Alternatives considered

- **Microservices:** network failure modes and operational cost with no matching need.
- **Next.js as the full stack:** simpler for a small site, but it does not provide the separate Python backend this project requires.
- **Separate repositories:** a contract change would need coordinated pull requests.

## Consequences

- Cross-cutting changes fit in one pull request.
- Pipelines need path filters to keep deployments independent.
- API changes must stay backward compatible for at least one release.
- Module boundaries depend on discipline and tooling, because the process does not enforce them.
- The system is heavier than a small portfolio strictly needs. That is accepted as a goal of the project, and it is why the pragmatism rules in [backend architecture](../architecture/backend-architecture.md#pragmatism) matter.
