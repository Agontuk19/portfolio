# Engineering Constitution

Permanent rules for this repository. They apply to every contributor, human or AI. **Claude must consult this file and the documents it points to before implementing any feature.**

"Must" and "never" are binding. "Prefer" allows an exception with a stated reason.

## 1. Project

A production-oriented, full-stack personal portfolio, built to be maintained for years by a very small team. Quality matters more than speed, and simplicity more than sophistication.

**Current state:** Phases 0 to 3 are complete. The public portfolio is live with the owner's content. Phase 4, owner access and project management, is in progress. A merge to `main` is released after the owner approves it. The dashboard at `/admin` has sign-in, an overview of visitors and technical status, manages projects, About, experience, research, skills and images, and changes the password. The rest of the profile still arrives through an import command. Setup and commands are in the [development workflow](docs/development/development-workflow.md#setup). Check the [roadmap](docs/roadmap.md) for the active phase, and update this paragraph when it changes.

## 2. Before you implement

1. Inspect the repository's real state. Do not assume a file, command or tool exists.
2. Confirm that the work belongs to the current [roadmap](docs/roadmap.md) phase, or that the owner asked for it.
3. Read the documents for the area you are changing:

| Changing | Read |
| --- | --- |
| Anything, for the first time | [System overview](docs/architecture/system-overview.md) |
| Any feature | [Product requirements](docs/product/requirements.md) |
| Tables, queries, migrations | [Database architecture](docs/architecture/database.md) |
| Endpoints, or frontend calls to them | [API contract](docs/architecture/api-contract.md) |
| `apps/api` | [Backend architecture](docs/architecture/backend-architecture.md) |
| `apps/web` | [Frontend architecture](docs/architecture/frontend-architecture.md) |
| Hosting, containers, deployment | [Infrastructure](docs/architecture/infrastructure.md) |
| Input, auth, secrets, uploads, personal data, permissions | [Security architecture](docs/security/security-architecture.md), [Security standards](docs/security/security-standards.md) |
| Any code | [Coding standards](docs/development/coding-standards.md), [Testing standards](docs/development/testing-standards.md) |
| Branches, commits, CI, migrations | [Development workflow](docs/development/development-workflow.md) |

4. Check the [decision index](docs/decisions/README.md) and [open questions](docs/decisions/open-questions.md).

**Stop and ask the owner** when the work would:

- depend on an open question or an ADR that is still **Proposed**;
- add a technology, service or architectural pattern;
- contradict an accepted ADR, the specification or a rule in this file;
- destroy data or weaken a security control.

An explicit instruction from the owner takes precedence over this file. If it conflicts with a rule here, point out the conflict, then record the outcome. If documents contradict each other, report it and do not choose silently.

## 3. Technology stack

| Area | Approved |
| --- | --- |
| Frontend | Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui |
| Backend | Python, FastAPI, Pydantic v2, SQLAlchemy 2.0 (synchronous), psycopg 3, Alembic |
| Database | PostgreSQL |
| Testing | Pytest, HTTPX2, pytest-cov, Vitest, React Testing Library, Playwright |
| Tooling | pnpm, uv, Docker, GitHub Actions, Ruff, mypy, import-linter, ESLint, Prettier, openapi-typescript |
| Hosting | Vercel (Hobby plan), Neon (Free plan), Vercel Blob |

[ADR-0013](docs/decisions/0013-supporting-libraries.md) lists the approved supporting libraries. Anything else needs approval under [section 8](#8-dependencies). Do not substitute equivalents, such as npm for pnpm or pip for uv.

## 4. Architecture

A monorepo with a modular monolith backend. The frontend and backend deploy independently and share only a versioned HTTP contract. Browsers reach only Next.js, which calls the private API.

1. Backend dependencies point inward: Presentation → Application → Domain. Infrastructure implements ports defined by Application.
2. The domain never imports a framework.
3. Route handlers contain no business logic.
4. Presentation never touches the database, a session or an ORM model.
5. Modules interact only through their public interface and along the [approved graph](docs/architecture/backend-architecture.md#modules). Circular dependencies are never allowed.
6. The frontend contains no business rules and never connects to the database.
7. API and schema changes stay compatible with the release already running.
8. Services are stateless.

Avoid unnecessary abstractions, premature optimization, extra services and giant files. Add structure when a present need calls for it, not in anticipation.

## 5. Repository conventions

- Applications live in `apps/web` and `apps/api`, documentation in `docs`.
- Create a directory when it has content. No empty placeholders.
- Keep configuration beside the application it configures. Only truly shared configuration goes at the root.
- Commit lockfiles, migrations and `.env.example`.
- Never commit secrets, build output or local environment files.
- Never edit generated files by hand.

## 6. Coding and testing

Full rules: [coding standards](docs/development/coding-standards.md) and [testing standards](docs/development/testing-standards.md).

- Code is fully typed. No `any` or `Any` without a stated reason.
- Suppressions name the specific rule and the reason.
- Handle errors explicitly and never swallow them.
- New behavior ships with tests. A bug fix includes a test that failed before it.
- Test database behavior on PostgreSQL, never SQLite.
- Never skip, delete or weaken a test or check to make a build pass.

## 7. Security

Full rules: [security standards](docs/security/security-standards.md).

- The repository is public. Never commit secrets, personal data, unpublished content or cloud identifiers.
- Never write a secret into code, logs, documentation or a commit. If one is exposed, tell the owner immediately so it can be rotated.
- Validate all external input on the server.
- Enforce authorization in the backend. Endpoints are protected unless explicitly public.
- Grant least privilege. Never store a long-lived hosting credential in GitHub.
- Implement authentication exactly as specified, with both factors always required. Never invent an alternative.
- Keep personal data out of logs, URLs and fixtures.

## 8. Dependencies

Before adding one, in order:

1. Can the platform, framework or a few clear lines do it?
2. Is it maintained, widely used, compatibly licensed and free of known serious vulnerabilities?
3. What does it cost in client bundle size, transitive packages and lock-in?

Then:

- **New technology, service, or anything that shapes architecture:** accepted ADR first.
- **Small supporting library:** get the owner's approval and justify it in the pull request.
- **Required companion of an approved tool,** such as an ASGI server for FastAPI: allowed, noted in the pull request.

Add packages with pnpm or uv, never by editing a lockfile. Separate runtime from development dependencies. Remove unused ones. Check current official documentation for versions and APIs instead of relying on memory. Upgrade major versions in their own pull request.

## 9. Documentation

- Update documentation in the same change as the behavior it describes.
- Record significant decisions as [ADRs](docs/decisions/README.md). Claude may propose them. Only the owner accepts them.
- State each fact in one place and link to it.
- Document only what exists, or label it clearly as planned.
- Commands in documentation must have been run successfully.

Changes to this file need the owner's approval, except for keeping the current state in section 1 accurate.

## 10. Git

Full rules: [development workflow](docs/development/development-workflow.md).

- `main` is always releasable. Work on short-lived branches named `<type>/<short-description>`.
- Use Conventional Commits: `feat(api): add project listing`.
- One purpose per pull request. Squash merge.
- Never force-push `main` or rewrite shared history.
- Claude commits, pushes or opens a pull request only when the owner asks.

## 11. Definition of Done

A change is done when every applicable item is true:

- [ ] It does what was asked, and nothing unrelated.
- [ ] It respects the architecture and module boundaries.
- [ ] Tests cover the new behavior, including failure and denied-access cases.
- [ ] Formatting, linting, type checks, tests and builds pass.
- [ ] It was exercised in a running system, not only in tests.
- [ ] The security [review checklist](docs/security/security-standards.md#review-checklist) has been answered.
- [ ] Interface changes are accessible and responsive.
- [ ] Migrations were reviewed and are backward compatible.
- [ ] Failures can be diagnosed from logs without exposing sensitive data.
- [ ] Documentation and ADRs are current.
- [ ] No unexplained suppressions, dead code or leftover debugging.

Report honestly. State what was not done or verified, and never describe an unrun check as passing.
