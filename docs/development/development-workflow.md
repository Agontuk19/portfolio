# Development Workflow

How a change goes from idea to production. See also [coding standards](coding-standards.md) and [testing standards](testing-standards.md).

## Setup

You need Git, Docker, [uv](https://docs.astral.sh/uv/) 0.14 and [pnpm](https://pnpm.io/) 12. On macOS, `brew install uv pnpm` installs the last two. They download the pinned Python and Node.js versions for this project without changing your own.

From the repository root:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
docker compose up --detach --wait
pnpm install
uv sync --project apps/api
```

Create the database schema, from `apps/api`:

```bash
uv run alembic upgrade head
uv run python -m portfolio_api.tasks import-content seed/development.json
```

The second command loads synthetic content, with images stored in `apps/api/.media`. Run it again at any time to reset that content.

Then run each application in its own terminal:

| Application | Directory | Command | Address |
| --- | --- | --- | --- |
| API | `apps/api` | `uv run uvicorn --factory portfolio_api.main:create_app --reload` | <http://localhost:8000/docs> |
| Web | root | `pnpm --filter web dev` | <http://localhost:3000> |

The home page should show the synthetic profile, "Sam Example".

To try sign-in, create a local account with `uv run python -m portfolio_api.tasks set-admin-account` from `apps/api`. Outside production, the second factor always uses the published secret that the command prints. Add it to an authenticator app. Then sign in at `/admin`.

## Everyday commands

From the repository root:

| Command | Purpose |
| --- | --- |
| `pnpm check` | Everything CI checks, except end-to-end tests and containers. Needs the database. |
| `pnpm check:api`, `pnpm check:web`, `pnpm check:contract` | One part of it |
| `pnpm generate:api` | Regenerate the OpenAPI document and TypeScript types |
| `pnpm --filter web format` | Format the frontend |
| `uv run --project apps/api ruff format apps/api` | Format the backend |
| `pnpm --filter web exec playwright install --only-shell chromium` | Install the test browser, once |
| `pnpm --filter web build`, then `pnpm --filter web test:e2e` | End-to-end tests against a production build |
| `uv run --project apps/api python -m portfolio_api.tasks import-content <file>` | Replace local projects, skills, experience and the profile with a [content file](#content-files) |
| `docker compose down` | Stop the database. Adding `--volumes` also deletes its data. |

Backend tests recreate a separate `portfolio_test` database, and end-to-end tests a `portfolio_e2e` database with the synthetic seed. Neither touches development data.

## Content files

Until the dashboard arrives in Phase 4, projects, skills, experience and the profile come from a JSON file that the import command applies. [`apps/api/seed/development.json`](../../apps/api/seed/development.json) shows every field, with image and resume paths relative to the file. The resume is a PDF, and its file name is the one visitors' browsers offer when they save it. List order is display order.

The command validates the whole file first, then replaces everything in one transaction: whatever the file leaves out is deleted, and a failure changes nothing. Running it twice changes nothing. A project's `published_at` is set when it is first published and kept after that.

Keep real content in `content/` at the repository root. Git ignores that folder, because unpublished content must never be committed. Importing to production is a [routine task](../runbooks/hosting-setup.md#routine-tasks).

## Making a change

1. **Understand.** Read [CLAUDE.md](../../CLAUDE.md), the relevant architecture document and any related ADR.
2. **Check decisions.** Read the relevant part of the [requirements](../product/requirements.md), [database design](../architecture/database.md) and [API contract](../architecture/api-contract.md). If the change relies on an [open question](../decisions/open-questions.md) or a proposed ADR, get it resolved first.
3. **Slice.** Prefer a thin change through all layers over completing one layer in isolation.
4. **Branch** from an up-to-date `main`.
5. **Implement**, with tests and documentation in the same change.
6. **Verify** by running the checks and using the feature.
7. **Open a pull request** and review your own diff first.
8. **Merge** when CI passes, approve the release, then confirm that its smoke test passed. See the [runbook](../runbooks/hosting-setup.md#routine-tasks).

## Branches

Trunk-based: `main` is always releasable, protected and changed only through pull requests. Branches are short-lived and named `<type>/<short-description>`, such as `feat/project-list`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `<type>(<optional scope>): <imperative summary>`.

| Type | Use |
| --- | --- |
| `feat` | New behavior |
| `fix` | Bug fix |
| `refactor` | No change in behavior |
| `perf` | Performance |
| `test` | Tests only |
| `docs` | Documentation only |
| `build`, `ci`, `chore` | Tooling and maintenance |

Scopes: `web`, `api`, `docs`. Mark breaking changes with `!` and explain them in the body. The body explains why, since the diff already shows what.

## Public repository

The repository is [public](../decisions/0016-public-repository.md). Before the first commit, set a GitHub `noreply` address for it. Assume that anything pushed is read immediately.

## Pull requests

- One purpose each. Separate refactoring from behavior changes.
- The description covers what changed, why, how it was verified, and any risk or rollback concern.
- Include screenshots for visible changes and call out migrations, permissions and new dependencies.
- Squash merge. The title follows the commit format, because it becomes the commit.
- With a single maintainer, self-review is acceptable, but it is still a distinct step against the [Definition of Done](../../CLAUDE.md#11-definition-of-done).

## Continuous integration

Every pull request must pass the following once the relevant part exists:

| Area | Checks |
| --- | --- |
| Web | Prettier, ESLint, TypeScript, Vitest, production build |
| API | Ruff lint and format, mypy, import-linter, Pytest, migrations apply to an empty database, models match migrations |
| Contract | Generated OpenAPI document and TypeScript types are up to date |
| End to end | Playwright on critical journeys |
| Containers | Both images build and do not run as root |
| Security | CodeQL, Dependabot and secret scanning |

Checks run the same commands locally and in CI. Never skip or weaken a check to get a merge. Fix it or remove it openly.

## API changes

1. Update the [API contract](../architecture/api-contract.md) if the design changes.
2. Implement the change and its tests.
3. Run the generation command and commit the OpenAPI document and types with the change.
4. Confirm that the frontend already in production still works.

## Database changes

1. Update the [database design](../architecture/database.md), change the ORM model and generate a migration.
2. Read it and correct names, defaults, constraints and data handling.
3. Apply it to a local database, and test it with existing rows if it transforms data.
4. Confirm the currently deployed release still works against the new schema.

## Documentation

Update documentation in the same pull request as the behavior it describes. Write an ADR using the [process](../decisions/README.md) when a decision is costly to reverse, adds a technology or departs from an existing decision.
