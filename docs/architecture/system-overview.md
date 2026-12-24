# System Overview

How the whole system fits together. Read this first, then the document for the part you are changing:

- [Backend architecture](backend-architecture.md)
- [Frontend architecture](frontend-architecture.md)
- [Database](database.md)
- [API contract](api-contract.md)
- [Infrastructure](infrastructure.md)
- [Security architecture](../security/security-architecture.md)

The reasons behind the design are in the [decision index](../decisions/README.md).

## Purpose

A production-oriented personal portfolio with two interfaces: a public website, and a private dashboard where the owner manages its content. [Product requirements](../product/requirements.md) define the scope.

## Architectural style

| Decision | Meaning here |
| --- | --- |
| Monorepo | One repository holds the frontend, backend, infrastructure and documentation. |
| Modular monolith | The backend is one deployable made of modules with enforced boundaries. Modules are not services. |
| Independently deployable | Frontend and backend have separate images, Cloud Run services and pipelines. Neither release requires the other to ship at the same moment. |

Rationale: [ADR-0002](../decisions/0002-modular-monolith-in-a-monorepo.md).

## Context

```mermaid
flowchart LR
    visitor[Visitor browser]
    owner[Owner browser]
    web["Frontend and BFF<br/>Next.js on Cloud Run"]
    api["Private backend<br/>FastAPI on Cloud Run"]
    db[("PostgreSQL<br/>Cloud SQL")]
    media[("Media<br/>Cloud Storage")]

    visitor -->|HTTPS| web
    owner -->|HTTPS, session cookie| web
    web -->|internal HTTPS, IAM| api
    api -->|SQL| db
    api -->|object API| media
```

Browsers reach the backend only through the Next.js server, which acts as a Backend-for-Frontend ([ADR-0006](../decisions/0006-browser-to-api-communication.md)). The backend is not publicly accessible. Images follow the same path ([ADR-0012](../decisions/0012-content-and-media.md)).

## Responsibilities

| Part | Owns | Does not own |
| --- | --- | --- |
| Frontend | Rendering, navigation, accessibility, SEO, input ergonomics, session cookie, origin checks | Business rules, database access, authoritative validation and authorization |
| Backend | Business rules, persistence, sessions, authorization, the API contract | Page layout and presentation copy |
| PostgreSQL | Durable relational state and integrity constraints | Binary files |
| Cloud Storage | Binary media | Metadata that needs querying |

## Repository layout

`infra/` does not exist yet. It is created in Phase 2.

```text
.
├── CLAUDE.md               Engineering constitution
├── README.md
├── apps/
│   ├── web/                Next.js application
│   └── api/                FastAPI application
├── infra/
│   └── terraform/          Google Cloud infrastructure
├── docs/
│   ├── architecture/
│   ├── decisions/          Architecture Decision Records
│   ├── development/
│   ├── product/
│   ├── security/
│   └── roadmap.md
└── .github/workflows/      CI and deployment
```

There is no shared `packages/` directory. Add one only when two JavaScript packages need the same code.

`apps/web` and `apps/api` never import each other's source. Their only link is the HTTP contract.

## API contract

- [API contract](api-contract.md) specifies the design. Once an endpoint exists, the generated OpenAPI document is authoritative for its exact shape.
- Routes are versioned under `/api/v1`.
- Because the deployables release separately, a backend release must keep working with the frontend version already in production.
- Additive changes are safe: new endpoints, new optional request fields, new response fields.
- Removing or renaming a field, or tightening validation, takes two releases: add the new form and migrate the frontend, then remove the old form.
- TypeScript types are generated from the OpenAPI document ([ADR-0008](../decisions/0008-generated-api-types.md)).

## Quality attributes

When these conflict, prefer the one higher in the list.

1. **Security.** Private by default, least privilege.
2. **Maintainability.** One person should be able to return after months away and change it safely.
3. **Correctness.** Types, constraints and tests catch mistakes before release.
4. **Performance.** Public pages meet the targets in [frontend architecture](frontend-architecture.md#performance).
5. **Cost.** Sized for personal-site traffic.
6. **Scalability.** Do not block it, and do not build for it in advance.

## Out of scope

Microservices, message brokers, event sourcing, CQRS with separate stores, Kubernetes, multi-region deployment and separate caches. Introducing any of these requires an accepted ADR backed by a measured need.
