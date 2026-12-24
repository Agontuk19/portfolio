# Testing Standards

Tests exist so that changes can be made with confidence. A test that cannot fail for a meaningful reason is a cost.

## Rules

1. New behavior ships with tests in the same change.
2. A bug fix starts with a test that fails because of the bug.
3. Test behavior through public interfaces, not private methods or call order.
4. Tests are deterministic: no real network, no reliance on order, no sleeps, and a controlled clock.
5. Fix or remove a flaky test promptly. Do not retry it into silence.
6. Never weaken an assertion or skip a test just to pass CI.

## Levels

Use the lowest level that can prove the behavior.

| Level | Tool | Proves | Dependencies |
| --- | --- | --- | --- |
| Backend unit | Pytest | Domain rules and use cases | In-memory fakes for ports |
| Backend integration | Pytest | Repositories, constraints, migrations | Real PostgreSQL |
| Backend API | Pytest, HTTPX2 | Routing, validation, authorization, error mapping | Application in process, real PostgreSQL where relevant |
| Frontend unit | Vitest, React Testing Library | Logic, formatting, client component behavior | Mocked API boundary |
| End to end | Playwright | Critical journeys across the system | Running frontend, backend and database |

## Backend

- Test the domain and application layers without FastAPI or a database. Difficulty doing so signals a boundary problem.
- **Never substitute SQLite for PostgreSQL.** Constraints, types and transactions differ. Use the same major version as production.
- Build the test schema by running migrations, not `create_all`, so that migrations are tested too.
- Isolate tests by rolling back a transaction or resetting state.
- Prefer small fakes to mocks. Mock only what we do not control.
- One test enumerates every route and fails if any outside the explicit public list accepts a request without a session.
- Every public content endpoint has a test proving that drafts are not visible.
- Implement the tests listed under [verification](../security/security-architecture.md#verification) with the feature they protect.

PostgreSQL for tests comes from Docker locally and a service container in GitHub Actions. This needs no extra library.

## Frontend

- Query by role and accessible name, as a user would. This also exposes accessibility gaps.
- Vitest does not support async Server Components. Move their logic into testable functions and cover the page with Playwright.
- Do not test shadcn/ui or Next.js themselves.
- Avoid large snapshots.

Client component tests use React Testing Library with jsdom. The approved tools are listed in [ADR-0013](../decisions/0013-supporting-libraries.md).

## End to end

- Cover a small number of journeys whose failure would matter to a visitor or the owner.
- Use role-based locators and web-first assertions. Never use fixed waits.
- Each test creates the data it needs.
- Sign in once per run and reuse the saved browser state, because a one-time code cannot be used twice. Tests compute the code from the published test secret. Never add a bypass for the second factor.
- Include keyboard use, and one mobile viewport, on critical pages.
- After deployment, run only smoke tests that leave no data behind.

## Coverage

CI reports backend coverage with pytest-cov. Coverage finds untested code. It does not measure quality, so there is no global percentage target. Review expects domain rules, use cases, authorization and error paths to be covered, and asks why when they are not.

## Structure

- Name tests after behavior: `test_unpublished_project_is_not_listed`.
- Arrange, act, assert, with one behavior per test.
- Use factory functions with sensible defaults, and show only the values that matter to the test.
- Python tests mirror the source under `apps/api/tests/`. Vitest tests sit beside their source as `*.test.ts(x)`. Playwright tests live in `apps/web/tests/e2e/`.
