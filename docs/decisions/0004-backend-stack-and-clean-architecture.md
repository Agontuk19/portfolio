# ADR-0004: Backend stack and pragmatic Clean Architecture

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The backend should keep business logic testable and independent of frameworks, without ceremony that outweighs a small domain.

## Decision

- Use Python with FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic and PostgreSQL. Use uv, Ruff and Pytest for tooling.
- Structure each module in four layers: Presentation, Application, Domain and Infrastructure, with dependencies pointing inward.
- Keep domain types, ORM models and API schemas separate.
- Allow thin paths for simple reads, as described in [backend architecture](../architecture/backend-architecture.md#pragmatism).

## Alternatives considered

- **Django:** its admin would give content authoring for free, but its ORM-centered design works against dependency inversion.
- **SQLModel:** merges ORM models and API schemas, which are kept apart here on purpose.
- **Routes calling the ORM directly:** quickest at first, but mixes HTTP, business and persistence concerns.

## Consequences

- Business logic can be tested without a database or web server.
- Some mapping code is required between layers.
- The administration dashboard must be built. Its scope is in [product requirements](../product/requirements.md).
