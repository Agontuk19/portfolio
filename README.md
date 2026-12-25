# Portfolio

A production-oriented personal portfolio: a Next.js frontend, a FastAPI backend and PostgreSQL, designed to run for free on Vercel and Neon.

## Status

**Deployed, features not started.** Both applications run in production and are connected, with quality gates in CI and an approved release for every change. There is no portfolio content yet. The next steps are in the [roadmap](docs/roadmap.md).

To run it, follow the [setup instructions](docs/development/development-workflow.md#setup).

## Stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | FastAPI, Pydantic v2, SQLAlchemy 2.0, psycopg 3, Alembic |
| Database | PostgreSQL |
| Testing | Pytest, Vitest, React Testing Library, Playwright |
| Delivery | GitHub Actions, Vercel, Neon, Docker for local development |

The architecture is a modular monolith in a monorepo, with an independently deployable frontend and backend. Browsers reach only the frontend, which calls a private API. Start with the [system overview](docs/architecture/system-overview.md).

## Documentation

| Topic | Document |
| --- | --- |
| Engineering rules | [CLAUDE.md](CLAUDE.md) |
| Product | [Requirements](docs/product/requirements.md) |
| System | [Overview](docs/architecture/system-overview.md) |
| Backend | [Architecture](docs/architecture/backend-architecture.md) |
| Frontend | [Architecture](docs/architecture/frontend-architecture.md) |
| Database | [Architecture](docs/architecture/database.md) |
| API | [Contract](docs/architecture/api-contract.md) |
| Infrastructure | [Architecture](docs/architecture/infrastructure.md) |
| Security | [Architecture](docs/security/security-architecture.md) and [standards](docs/security/security-standards.md) |
| Process | [Development workflow](docs/development/development-workflow.md) |
| Code | [Coding standards](docs/development/coding-standards.md) |
| Operations | [Hosting setup and routine tasks](docs/runbooks/hosting-setup.md) |
| Tests | [Testing standards](docs/development/testing-standards.md) |
| Decisions | [Records](docs/decisions/README.md) and [open questions](docs/decisions/open-questions.md) |
| Plan | [Roadmap](docs/roadmap.md) |

## Contributing

Read [CLAUDE.md](CLAUDE.md) first, then follow the [development workflow](docs/development/development-workflow.md).

## License

No license has been chosen, so all rights are reserved. See [OQ-4](docs/decisions/open-questions.md#oq-4-license).
