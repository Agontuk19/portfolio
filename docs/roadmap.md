# Development Roadmap

Phases are ordered by dependency and risk, not by date. A phase is finished when its exit criteria are met. Identifiers such as PUB-4 refer to [product requirements](product/requirements.md).

| Phase | Goal | Delivers | Status |
| --- | --- | --- | --- |
| 0 | Foundation and specification | Documents | Complete |
| 1 | Scaffolding and quality gates | Empty applications, CI | In progress: GitHub steps remain |
| 2 | Walking skeleton in the cloud | Deployment pipeline | Planned |
| 3 | First vertical slice | PUB-3, PUB-4 | Planned |
| 4 | Owner access and project management | ADM-1, ADM-3, ADM-10, ADM-11 | Planned |
| 5 | Remaining content | PUB-1, 2, 5 to 8; ADM-4 to 7, ADM-12 | Planned |
| 6 | Contact, analytics and overview | PUB-9; ADM-2, 8, 9 | Planned |
| 7 | Hardening and launch | Production readiness | Planned |

## Phase 1: Scaffolding and quality gates

**1. Repository**
- [x] Install missing tools and pin versions of Node.js, pnpm, Python and uv.
- [ ] Set a `noreply` commit address.
- [x] Check that no file contains secrets or personal data.
- [x] Initialize Git with `main`.
- [ ] Make the first commit, after the address is set.
- [x] Add `SECURITY.md` and Dependabot configuration.

**2. Backend**
- [x] Create the uv project in `apps/api` with the approved development tools.
- [x] Add the application factory, typed settings, JSON logging, problem responses, and the live and ready endpoints.
- [x] Run PostgreSQL 18 in Docker. Create an empty Alembic baseline.
- [x] Configure Ruff, strict mypy and import-linter.

**3. Frontend**
- [x] Create the pnpm workspace and `apps/web` with one plain page.
- [x] Configure strict TypeScript, ESLint with import boundaries, Prettier, Tailwind CSS and shadcn/ui.
- [x] Validate environment variables on the server.

**4. Contract and tests**
- [x] Create the OpenAPI and TypeScript generation command.
- [x] Add one meaningful test each for Pytest, Vitest and Playwright.

**5. Delivery**
- [x] Write Dockerfiles for both applications, running as non-root users.
- [x] Write the pull request workflow with read-only permissions and pinned actions.
- [x] Document setup commands after running them in a fresh clone.

**6. GitHub, with the owner**
- [ ] The owner creates the public repository and approves the first push.
- [ ] Protect `main`: pull requests, passing checks, no force pushes.
- [ ] Require approval for all external contributors' workflows. Enable secret scanning, push protection, CodeQL, Dependabot and private vulnerability reporting.

**Exit:** a fresh clone can be set up from the documentation alone, both applications and their containers run locally, and CI is shown to fail for a broken type, layer, contract and test.

**Not included:** portfolio features, database tables, authentication, visual design and cloud resources.

## Phase 2: Walking skeleton in the cloud

Deploying early exposes infrastructure problems while the application is trivial.

**Before starting:** the owner confirms the cost estimate and the region in [ADR-0017](decisions/0017-region-budget-and-entry-point.md), which is costly to change afterwards.

- Create the budget alert first. Bootstrap Terraform state and Workload Identity Federation.
- Provision the network, services, identities, database and secrets.
- Automate the release flow, including rollback.
- Add logs, the uptime check and the basic alerts.
- Verify the assumptions marked for this phase in [infrastructure](architecture/infrastructure.md): usable connections, private access to `api`, manual query access and the client address header.

**Exit:** a merge reaches production with only an approval, `web` reads through `api` from the database, `api` is proven unreachable from the internet, and a rollback has been rehearsed.

## Phase 3: First vertical slice

Projects and skills, from table to public page, using seed data.

- Create the `media_assets`, skills and project tables, with a repeatable development seed.
- Implement the public project and skill endpoints and pages, including Markdown rendering.
- Establish the visual design, tokens, layout, CSP and error pages.
- Set the reference patterns for layers, errors, data access and tests.

**Exit:** the slice is live with approved content, tested at every level, and the documents are corrected wherever practice proved them wrong.

## Phase 4: Owner access and project management

Authentication comes with the first feature that needs it.

- Implement provisioning, sign-in with both factors, sessions, throttling and password change.
- Rehearse provisioning and recovery, and turn the procedure into a runbook.
- Build the dashboard shell and project, skill and media management.

**Exit:** the owner can publish a project without a deployment, and the authentication, CSRF and upload tests in [verification](security/security-architecture.md#verification) pass. A focused security review is complete.

## Phase 5: Remaining content

- Add publications, experience, education and blog, on both sides, reusing the established patterns.
- Add the site profile, then complete Home, About, metadata, sitemap and RSS.

**Exit:** all listed requirements meet their acceptance criteria, and public pages meet the accessibility and performance targets.

## Phase 6: Contact, analytics and overview

- Add the contact form, message management, notification and retention job.
- Add page view totals, analytics and the overview.

**Exit:** limits and automatic deletion are proven by tests, and a privacy notice describes what is stored.

## Phase 7: Hardening and launch

**Before starting:** the owner registers a domain and confirms the load balancer cost ([ADR-0017](decisions/0017-region-budget-and-entry-point.md)).

- Review against the security documents and close the findings.
- Rehearse in staging, restore a backup and write the runbooks.
- Tune alerts, instance limits and cost.
- Add the load balancer and connect the domain. Verify HTTPS, HSTS, indexing and social previews.

**Exit:** the restore succeeded within target, no critical or high risk is unaddressed, and the site is live on its domain or the owner has chosen to launch without one.

## After launch

Regular dependency updates, yearly secret rotation and restore tests, periodic access and cost reviews, and improvements based on evidence.
