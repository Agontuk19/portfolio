# Infrastructure

Vercel and Neon, on free plans, released by GitHub Actions. Rationale and accepted limits: [ADR-0018](../decisions/0018-free-hosting.md). Production has run since 2026-12-25. The [setup runbook](../runbooks/hosting-setup.md) explains how it was created.

## Topology

```mermaid
flowchart LR
    user[Browser] -->|HTTPS| web["Vercel project: web<br/>public"]
    web -->|HTTPS and OIDC token| api["Vercel project: api<br/>protected"]
    cron["Vercel cron"] -->|daily| api
    api -->|TLS, pooled| db[("Neon<br/>PostgreSQL 18")]
    api --> blob[("Vercel Blob<br/>private store")]
    actions["GitHub Actions"] -->|migrations| db
    owner["Owner's machine"] -->|import, provisioning, export| db
```

Everything runs in Singapore, the nearest shared region to the expected visitors in Bangladesh: Vercel `sin1` and Neon `aws-ap-southeast-1`. Moving the database later means an export and a restore.

| Project | Root directory | Runs | Public |
| --- | --- | --- | --- |
| `web` | `apps/web` | Next.js | Yes |
| `api` | `apps/api` | FastAPI, through a module-level `app` that calls the application factory | No |

**No payment method is added to either account.** This is what guarantees that a limit can never become a bill.

## Access to `api`

- Vercel Authentication protects **all deployments** of `api`, including its production address. Standard protection is not enough, because it leaves production public.
- `web` production is a Trusted Source of `api` production. It sends its short-lived token in `x-vercel-trusted-oidc-idp-token`. No secret is shared.
- Vercel answers a rejected call with a sign-in page or a redirect, not a problem response. The API client therefore refuses redirects and treats anything that is not the expected JSON as an error.
- No shareable link, protection exception or automation bypass secret is created for `api`.
- `web` sends its identity to an `https` address and never to a plain `http` one, which is for local use and containers. On Vercel it refuses to start with a plain `http` address.

Checked from outside on 2026-12-25: the production address and the addresses generated for the project and its branch refuse anonymous requests, other methods and forged tokens. The smoke test repeats this for the production address after each release.

## Database

| Setting | Value |
| --- | --- |
| Version | PostgreSQL 18 |
| Compute | Fixed at 0.25 CU, the smallest size |
| Sleep | After 5 idle minutes. This cannot be turned off. |
| Connections | TLS with certificate verification. The applications enforce this, whatever the address says. |

- `api` uses the pooled address. Pooling works per transaction, so session state does not carry over and psycopg's automatic prepared statements are turned off.
- Migrations and exports use the direct address. Migrations refuse the pooled one.
- Trusted certificates come from `certifi`, a required companion of psycopg, whose packaged OpenSSL does not find the system's certificates.
- Each `api` instance holds at most 4 connections ([ADR-0009](../decisions/0009-database-access-mode.md)). Vercel decides how many instances run. The pooler absorbs the difference.
- The [database roles](database.md#database-roles) are created with SQL. Roles created in the Neon console are administrators and are never used by the applications.

### Staying within the compute allowance

The allowance is about 400 waking hours a month. A crawler that caused one query every five minutes would use it up, and the database would then stop until the next month. Therefore:

- Public reads are [cached for a day](frontend-architecture.md#rendering-and-caching) and refreshed when content is published.
- Uptime checks and `/health/live` never query the database.
- Only real page views from a browser are counted, not requests.
- If the database is unavailable, cached public pages continue to work.

Check usage monthly in the Neon console.

## Configuration

- Each application has a `vercel.json` with its region, function limits, cron job and deployable branches.
- Settings that exist only in a dashboard are listed in the [setup runbook](../runbooks/hosting-setup.md).
- Sensitive values are Vercel **secret** variables, which cannot be read back. They are set for production only.
- A variable takes effect at the next deployment. A rollback restores the values of the earlier deployment.
- Functions time out after 30 seconds. The `web` client times out after 10 seconds, which allows for a sleeping database. It retries reads once after a connection failure and never retries writes.

## Environments

| Environment | Purpose | Data | Runs on |
| --- | --- | --- | --- |
| Development | Daily work | Synthetic seed data | Local machine, PostgreSQL in Docker, local folder for media |
| CI | Automated checks | Synthetic, disposable | GitHub Actions |
| Staging | Rehearsing risky changes | Synthetic | Vercel preview deployments and a separate Neon project |
| Production | Live site | Real | Vercel production and its own Neon project |

- Preview deployments are off for every branch except `staging`, so pull requests never reach a cloud environment.
- Staging is used on demand, before a migration that rewrites or removes data, a major framework upgrade, and the first launch. Vercel Authentication restricts it to the owner.
- Production data is never copied elsewhere, except into the owner's [export](#backup-and-recovery).

## CI/CD

Pull requests run the [required checks](../development/development-workflow.md#continuous-integration). A merge to `main` releases the parts that changed:

```mermaid
flowchart LR
    merge[Merge to main] --> checks[Checks]
    checks --> approve[Owner approval]
    approve --> migrate["Migrate<br/>api only"]
    migrate --> branch[Move release branch]
    branch --> deploy[Vercel builds and deploys]
    deploy --> smoke[Smoke test via web]
    smoke -->|fails| rollback[Owner rolls back]
```

- Vercel deploys production from `release/api` and `release/web`, never from `main`. Moving one of these branches to the approved commit is what releases it. The branches never receive other commits.
- Moving a branch works only forward. The workflow waits for the result that Vercel reports on the commit.
- **Approval** is a required review on the protected `production` environment, which accepts only `main`. The migration credential is available only there, and is the only production credential in GitHub.
- The workflow's write permission is limited to the job that moves the branches.
- Releases are independent. If a feature needs both, `api` goes first and `web` follows once Vercel reports that `api` is deployed.
- GitHub cannot reach `api`, so it is tested through `web`. Smoke tests are read-only. They also check that the website runs the new commit, because Vercel can report success for a deployment that is not live.
- **Rollback** uses Vercel's Instant Rollback. The free plan can return only to the immediately previous deployment. To go further back, release forward with a revert.
- After a rollback, Vercel holds back new releases until the rollback is undone. The runbook includes this step.
- A rollback does not reverse migrations, which is why schema changes stay [backward compatible](backend-architecture.md#migrations).

## Containers

Vercel builds the applications from source. The Dockerfiles are not deployed. CI builds them so that the project can move to another host.

- Multi-stage builds on pinned base images, running as a non-root user and listening on `PORT`.
- No secrets, development dependencies or environment-specific values.

## Identity

| Identity | May |
| --- | --- |
| `web` | Call `api`. Holds no secret. |
| `api` | Use the database as `portfolio_api`, and the media store |
| GitHub `production` environment | Change the schema as `portfolio_migrate`, and move the release branches |
| Owner | Everything, through GitHub, Vercel and Neon |

The owner's three accounts are the [root of trust](../security/security-architecture.md#provisioning-and-recovery).

## Storage

Media lives in one private Vercel Blob store. Only `api` can read or write it, and visitors receive images through `web` ([ADR-0012](../decisions/0012-content-and-media.md)). Browsers and Vercel's CDN cache images for a year, which should keep reads far below the free limit of 10,000 a month. The store holds 1 GB and has no undelete.

## Scheduled work

A Vercel cron job calls `GET /internal/maintenance` on `api` once a day, for [data retention](database.md#retention). It authenticates with `CRON_SECRET`. The same cleanup runs after each successful sign-in, so a missed run is harmless.

Confirm after its first release that the cron job passes the protection of `api`. If not, schedule it on `web`, which forwards the call.

## Backup and recovery

Targets: lose at most 7 days of data, restore within 4 hours.

| Situation | Recovery |
| --- | --- |
| Mistake noticed within 6 hours | Neon restores the database to an earlier moment |
| Anything older, or a lost account | The latest weekly export |

- **Weekly, and after significant writing,** the owner runs a [documented command](../runbooks/backup-and-recovery.md) that exports the content and the images to an encrypted file on their own disk ([ADR-0022](../decisions/0022-encrypted-exports.md)). The last four exports are kept, because they contain contact messages.
- The command records an `export_completed` audit event, and the dashboard shows its date as a reminder.
- Exports never run in GitHub Actions, whose artifacts are public.
- Take a Neon snapshot before a migration that removes or rewrites data. The free plan keeps one.
- **Before launch, and yearly, restore an export** to a temporary database, verify it and record the time taken. The [runbook](../runbooks/backup-and-recovery.md) holds the procedure and the last result.

## Observability

- Applications write structured JSON logs to standard output. **Vercel keeps them for one hour,** so they help only while a problem is happening.
- Security and content events are stored as [audit events](../security/security-architecture.md#audit-logging) and shown in the dashboard.
- Suspicious sign-ins are shown in the dashboard. A scheduled workflow requests the home page every three hours ([ADR-0020](../decisions/0020-alerts-without-new-services.md)).

| Signal | Where | First action |
| --- | --- | --- |
| Site down or failing | Visiting the site, or GitHub's email about the failed **Uptime** workflow | Check the latest release, then roll back |
| Usage limit approaching | Email from Vercel, or the Neon console | Find the cause before the limit is reached |
| Suspicious sign-in or account change | Audit events | Follow the [recovery table](../security/security-architecture.md#provisioning-and-recovery) |
| New message | Dashboard overview | Open the message |

## Cost

| Item | Monthly USD |
| --- | --- |
| Vercel, both projects and media | 0 |
| Neon, production and staging | 0 |
| Custom domain, optional | A yearly fee to a registrar |

If a limit is reached regularly, first reduce the use. Upgrading a plan needs the owner's decision and a new ADR.
