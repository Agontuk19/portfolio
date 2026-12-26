# Backend Architecture

FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic and PostgreSQL, organized as a modular monolith with a pragmatic Clean Architecture. Rationale: [ADR-0004](../decisions/0004-backend-stack-and-clean-architecture.md).

## Layers

| Layer | Contains | May import |
| --- | --- | --- |
| Domain | Entities, value objects, business rules, domain errors | Standard library and `shared/errors.py` |
| Application | Use cases, ports (`Protocol`s), commands, results, transaction boundaries | Domain |
| Infrastructure | ORM models, repositories, storage and external clients | Application, Domain |
| Presentation | Routers, request and response schemas, HTTP mapping | Application, and Domain types when needed |

```mermaid
flowchart TD
    P[Presentation] --> A[Application]
    I[Infrastructure] -->|implements ports| A
    A --> D[Domain]
    I --> D
    W[Composition root] -.wires.-> P
    W -.wires.-> I
```

Arrows are source-code dependencies. Application defines what it needs as a port and Infrastructure implements it, so business logic never depends on a framework or driver.

### Hard rules

1. Domain never imports FastAPI, Pydantic or SQLAlchemy.
2. Application never imports FastAPI or SQLAlchemy.
3. Presentation never imports Infrastructure, a database session or an ORM model.
4. Route handlers parse input, call one use case and map the result. They contain no business decisions.
5. ORM models never leave Infrastructure.
6. API schemas are separate from ORM models, so a column change cannot silently change the public contract.

## Structure

```text
apps/api/
├── pyproject.toml
├── alembic.ini
├── migrations/
├── src/portfolio_api/
│   ├── main.py                 Application factory
│   ├── health.py               Health endpoints
│   ├── export_openapi.py       Writes the document for type generation
│   ├── asgi.py                 Entry point for Vercel
│   ├── tasks.py                Commands the owner runs: content import, provisioning and exports
│   ├── backup.py               Encrypted exports and their restore
│   ├── shared/                 Configuration, logging, database, base errors, rate limiting, audit events
│   └── modules/
│       └── <module>/           identity, media, portfolio, blog, contact, insights
│           ├── public.py       The only file other modules may import
│           ├── dependencies.py Composition: binds ports to implementations
│           ├── domain/
│           ├── application/
│           ├── infrastructure/
│           └── presentation/
└── tests/
    ├── unit/
    ├── integration/
    └── api/
```

- Create a layer directory when it has content. Do not commit empty placeholders.
- Start each layer as one file and split it by concept when it becomes hard to navigate.
- `shared/` holds technical plumbing only. Business concepts belong to a module.
- `shared/` is not a way around the layer rules. `shared/errors.py` is framework-free and any layer may import it. Database code in `shared/` is for Infrastructure and the composition root only.

### Composition root

`main.py`, `asgi.py`, `tasks.py` and each module's `dependencies.py` are the only places that connect layers. `dependencies.py` imports Infrastructure and exposes use cases as FastAPI dependencies. Routers import the provider from `dependencies.py` and see only the use case type. That indirect import is a deliberate exception. A direct import from Presentation to Infrastructure is a violation.

## Modules

A module groups one business capability, not one table.

| Module | Responsibility | May depend on |
| --- | --- | --- |
| `identity` | Administrator account, both authentication factors, sessions, login throttling rules | None |
| `media` | Image validation, storage and metadata | None |
| `portfolio` | Site profile, projects, skills, publications, experience, education | `media` |
| `blog` | Posts and tags | `media` |
| `contact` | Contact messages and their retention | None |
| `insights` | Page view and visitor totals, technical status and the dashboard overview | `portfolio`, `blog`, `contact` |

This is the complete approved graph, checked by import-linter. [Database architecture](database.md#module-ownership) lists the tables each module owns.

Three interactions need care:

- **Protection:** `main.py` mounts every administrative router under one parent that requires a session from `identity`. Other modules do not import `identity`.
- **Media in use:** before deleting an image, `media` must ask whether content refers to it. `media` defines a port for this question, `portfolio` and `blog` answer it through `public.py`, and `main.py` connects them. The dependency therefore never points from `media` to content.
- **Rate limiting:** the counter is technical and lives in `shared/`. Each module decides its own limits.

Rules:

- A module imports another only through that module's `public.py`.
- `public.py` exposes functions or protocols and plain data types. It never exposes ORM models or sessions.
- Module dependencies form an acyclic graph. If two modules need each other, merge them or move the use case that joins them into the one that depends on the other.
- A module reads and writes only its own tables. Foreign keys across modules are allowed for integrity. Cross-module ORM relationships are not.

## Pragmatism

The layers exist to protect business logic. Where there is little logic, keep the code thin.

- **Simple reads:** a query port may return an application-level read model directly. It does not need a domain entity.
- **Ports:** define one where Application crosses an I/O boundary. Do not define interfaces between classes in the same layer.
- **Use cases:** a function is enough. Use a class when it has dependencies worth injecting together.
- **Generic base repositories, mediators, event buses and dependency injection containers:** do not add them.
- **Domain events:** do not add them until two modules need to react to the same change.

What is never traded away: the hard rules above.

## Persistence

- The schema is defined in [database architecture](database.md).
- SQLAlchemy 2.0 typed declarative style: `Mapped[...]`, `mapped_column`, `select()`.
- One session per request. The use case decides when to commit, through a small unit-of-work port. Repositories never commit.
- Express integrity in the database: foreign keys, `NOT NULL`, unique and check constraints.
- Store timestamps as `timestamptz` in UTC.
- Load relationships explicitly. Lazy loading in a loop is a defect.
- List endpoints are always bounded.
- Access is synchronous, through psycopg 3. Handlers that use it are declared with `def`. Pool and concurrency settings are in [ADR-0009](../decisions/0009-database-access-mode.md).

### Migrations

- Every schema change is an Alembic migration. Never call `create_all` outside throwaway experiments.
- Read and correct autogenerated migrations before committing them.
- Never edit a migration that has been applied to a shared environment.
- Migrations run as a separate release step, never at application startup, because several instances may start at once.
- Schema changes stay compatible with the running release: expand, migrate data, then contract in a later release.

## API conventions

[API contract](api-contract.md) defines every endpoint, schema and error code. In code:

- Resource paths are plural nouns in kebab-case. JSON fields are `snake_case`.
- Every route declares a response model, status codes and an operation ID.
- Request schemas reject unknown fields.
- Errors use `application/problem+json` (RFC 9457) with a stable machine-readable `code`.
- Domain and application errors map to HTTP in one central handler, not in each route.
- Unexpected errors return a generic 500. Details go to the log only.

| Endpoint | Purpose |
| --- | --- |
| `/health/live` | The process responds. Checks no dependencies. |
| `/health/ready` | The database is reachable. |

Do not make liveness depend on the database: an outage would then restart healthy instances.

## Configuration

Settings come from environment variables, parsed once at startup into a typed object, and the process fails immediately if one is missing or invalid. Only `shared/` reads the environment.

## Runtime constraints

The code runs as Vercel functions, which shapes it:

- Instances are disposable. Keep no durable state in memory or on disk.
- An instance may be frozen or stopped after a response. Do not start work that outlives it.
- In-memory limits and caches are per instance and are not a global guarantee.
- The number of instances is not under our control. `api` therefore connects through [Neon's pooler](infrastructure.md#database), where session state does not carry over between transactions.

## Observability

- Log structured JSON to standard output with a severity and a trace or request identifier.
- Log unexpected exceptions once, at the boundary.
- Never log secrets, tokens, request bodies or personal data.

## Enforcement

Ruff covers style, mypy in strict mode covers types, and import-linter covers layers and the module graph. All three fail CI. The contracts are listed in [ADR-0007](../decisions/0007-python-type-and-boundary-checking.md). Reviewers still judge what tools cannot: whether logic sits in the right layer.
