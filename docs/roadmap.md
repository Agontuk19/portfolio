# Development Roadmap

Phases are ordered by dependency and risk, not by date. A phase is finished when its exit criteria are met. Identifiers such as PUB-4 refer to [product requirements](product/requirements.md).

| Phase | Goal | Delivers | Status |
| --- | --- | --- | --- |
| 0 | Foundation and specification | Documents | Complete |
| 1 | Scaffolding and quality gates | Empty applications, CI | Complete |
| 2 | Walking skeleton in the cloud | Deployment pipeline | Complete |
| 3 | First vertical slice | PUB-3, PUB-4, the Home introduction | In progress |
| 4 | Owner access and project management | ADM-1, ADM-2, ADM-3, ADM-9, ADM-10, ADM-11, ADM-13 | In progress |
| 5 | Remaining content | PUB-1, 2, 5 to 8; ADM-4 to 7, ADM-12 | Planned |
| 6 | Contact | PUB-9; ADM-8 | Planned |
| 7 | Hardening and launch | Production readiness | Planned |

## Phase 1: Scaffolding and quality gates

**1. Repository**
- [x] Install missing tools and pin versions of Node.js, pnpm, Python and uv.
- [x] Set a `noreply` commit address.
- [x] Check that no file contains secrets or personal data.
- [x] Initialize Git with `main`.
- [x] Make the first commit.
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
- [x] The owner creates the public repository and approves the first push.
- [x] Protect `main`: pull requests, passing checks, no force pushes.
- [x] Require approval for all external contributors' workflows. Enable secret scanning, push protection, CodeQL, Dependabot and private vulnerability reporting.

**Exit:** a fresh clone can be set up from the documentation alone, both applications and their containers run locally, and CI is shown to fail for a broken type, layer, contract and test.

**Not included:** portfolio features, database tables, authentication, visual design and cloud resources.

## Phase 2: Walking skeleton in the cloud

Deploying early exposes infrastructure problems while the application is trivial.

**Before starting:** the owner creates the Vercel and Neon accounts without a payment method, turns on multi-factor authentication for both, and opts out of AI model training in Vercel.

- [x] Create both Vercel projects, the Neon project, its roles and the secrets. Follow the [setup runbook](runbooks/hosting-setup.md) and correct it.
- [x] Add the Vercel entry point for `api`, the pooled database settings, and the service identity in the API client.
- [x] **Prove that `api` refuses anonymous requests on every address before going further.**
- [x] Automate the release flow with migrations, approval, release branches and the smoke test.
- [x] Rehearse a rollback and the return to the newer release.

Checks that need a feature to exist moved to the phase that adds it: cache revalidation, the visitor's address and the scheduled job to Phase 4.

**Exit:** a merge reaches production with only an approval, `web` reads through `api` from the database, `api` is proven private, and a rollback has been rehearsed.

## Phase 3: First vertical slice

Projects, skills and the profile, from table to public page.

The owner moved the profile here from Phase 5 on 2026-12-25, so that the approved home page has its introduction and portrait from the start. Until the dashboard exists, real content arrives through an import command.

- [x] Create the `media_assets`, skill, project and `site_profile` tables, with a repeatable development seed of synthetic data.
- [x] Add an import command that loads the owner's content from a file kept out of git, and stores images in Blob storage.
- [x] Implement the public profile, project, skill and media endpoints, and the public pages, including Markdown rendering.
- [x] Show GitHub activity on the home page ([ADR-0019](decisions/0019-github-activity.md)).
- [x] Establish the visual design, tokens, layout, CSP and error pages.
- [x] Set the reference patterns for layers, errors, data access and tests.

The first release with the owner's content went live on 2026-12-26. Clearing the website cache by hand works on Vercel. The owner moved the check of cache revalidation to Phase 4, because nothing triggers it until the dashboard exists.

**Exit:** the slice is live with the owner's content, tested at every level, and the documents are corrected wherever practice proved them wrong.

## Phase 4: Owner access and project management

Authentication comes with the first feature that needs it.

- [x] Implement provisioning, sign-in with both factors, sessions, throttling and password change in the API.
- [x] Build the sign-in page.
- [x] Build the password page.
- [x] Store audit events, and remove expired data every day.
- [x] Build the overview with visitors, technical status and audit events. The owner moved it here from Phase 6 on 2026-12-26.
- [x] Add the export command, and the uptime check from [ADR-0020](decisions/0020-alerts-without-new-services.md).
- [x] Rehearse provisioning and recovery locally, and turn the procedure into a [runbook](runbooks/backup-and-recovery.md).
- [x] Build the dashboard shell and project management, with cover upload.
- [x] Build About, experience, research and skill management. The owner moved all but skills here from Phase 5 on 2026-12-26.
- [x] Build media management.
- [x] Do the focused [security review](security/security-architecture.md#security-reviews).
- [x] Revalidate the affected cached data after every change.
- Confirm on Vercel that the live site updates in every instance.

**Exit:** the owner can publish a project without a deployment, the live site shows it within five minutes, and the authentication, CSRF and upload tests in [verification](security/security-architecture.md#verification) pass. A focused security review is complete.

## Phase 5: Remaining content

- Add publications, education and blog on both sides, reusing the established patterns, and editing of the rest of the profile in the dashboard.
- [x] Add metadata, the sitemap and structured data. The owner moved this forward on 2026-12-30.
- Complete Home and About with the remaining sections, then RSS.

**Exit:** all listed requirements meet their acceptance criteria, and public pages meet the accessibility and performance targets.

## Phase 6: Contact

- Add the contact form, message management and daily retention.
- Show unread messages in the overview.

**Exit:** limits and automatic deletion are proven by tests, and a privacy notice describes what is stored.

## Phase 7: Hardening and launch

**Before starting:** the owner decides whether to register a domain, which costs a yearly fee.

- Review against the security documents and close the findings.
- Rehearse in staging, restore an export and write the runbooks.
- Compare real usage with the free allowances.
- Connect the domain, if there is one. Verify HTTPS, HSTS, indexing and social previews.

**Exit:** the restore succeeded within target, no critical or high risk is unaddressed, and the site is live on its domain or the owner has chosen to launch without one.

## After launch

Regular dependency updates, yearly secret rotation and restore tests, monthly usage checks, weekly exports, periodic access reviews, and improvements based on evidence.
