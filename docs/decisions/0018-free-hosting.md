# ADR-0018: Free hosting on Vercel and Neon

- **Status:** Accepted
- **Date:** 2026-12-25

Accepted by the owner, including the limits below. Supersedes [ADR-0005](0005-google-cloud-with-terraform.md), [ADR-0011](0011-low-cost-private-deployment.md) and [ADR-0017](0017-region-budget-and-entry-point.md), and amends the records listed [below](#records-amended).

## Context

The owner must host the site and cannot pay a monthly fee. The Google Cloud design costs about 12 to 16 USD a month, and 18 USD more at launch. Cloud SQL has no permanent free tier, a billing card is required, and a budget alert does not stop spending.

Nothing has been provisioned, so changing now costs only documentation.

## Decision

| Need | Choice |
| --- | --- |
| `web` and `api` | Two Vercel projects on the free Hobby plan, both from this repository |
| PostgreSQL 18 | Neon, Free plan |
| Media | A private Vercel Blob store |
| Region | Singapore: Vercel `sin1` and Neon `aws-ap-southeast-1` |
| Address | The free `vercel.app` address. A custom domain is optional. |

- **Region:** the owner expects most visitors from Bangladesh. Singapore is the nearest region that both providers offer. Vercel also has Mumbai, but Neon does not, and each page can need several database queries, so the applications stay beside the database.
- **No payment method is added to either account.** Exceeding a limit then pauses a feature instead of creating a bill.
- **`api` stays private.** Vercel Authentication covers all of its deployments, including production. `web` is its only trusted source and proves its identity with a short-lived OIDC token. This replaces Cloud Run IAM.
- **Releases** run migrations after the owner's approval, then move a release branch that Vercel deploys. No Vercel credential is stored in GitHub.
- **Audit events** are stored in PostgreSQL, because the free plan keeps logs for one hour.
- **Provisioning** the administrator runs on the owner's machine against the production database, so no job and no temporary password hash secret are needed.
- **Maintenance** runs daily through a Vercel cron job, which can only send `GET`. `GET /internal/maintenance` is therefore an accepted exception to the rule that `GET` never changes state. It requires a secret, takes no input, and only deletes rows that are already expired.
- **Terraform is dropped.** Settings live in each application's `vercel.json` where possible. The rest are listed in a setup runbook.
- **The Dockerfiles stay** and CI keeps building them. They are the way out if a free plan ends.

Details are in [infrastructure](../architecture/infrastructure.md).

## Limits accepted

| Limit | Consequence |
| --- | --- |
| Hobby is for personal, non-commercial use | The site must not sell services or carry advertising |
| Vercel may change or end the plan, or remove a project, without notice | Code, exports and containers must allow a move |
| Vercel may use Hobby content to train AI models unless the owner opts out | The owner opts out before the first deployment |
| 4 hours of active CPU a month | Ample for a personal site, but a flood of requests could pause it for 30 days |
| Neon: 100 compute hours, about 400 hours awake at the smallest size | Public data is cached, so that visits do not wake the database |
| Neon: 1 GB of storage, 5 GB of transfer | Images are kept out of the database and out of Neon |
| Neon: 6 hours of restore history, no scheduled backups | The owner makes a weekly export. **Up to 7 days of changes can be lost, instead of 24 hours.** |
| Logs last one hour and cannot raise alerts | Audit events are stored. Notifications need [OQ-6](open-questions.md#oq-6-notifications-and-uptime). |
| No record of who read a secret | Detection is weaker than in ADR-0014. Vercel secrets cannot be read back after saving. |
| The database is reachable from the internet | Encrypted connections, long random passwords and a role that cannot change the schema |
| Requests are limited to 4.5 MB | Uploads are limited to 4 MB instead of 5 MB |

## Records amended

| ADR | Change |
| --- | --- |
| [0006](0006-browser-to-api-communication.md) | Vercel protects `api`, instead of Cloud Run ingress and IAM |
| [0009](0009-database-access-mode.md) | `api` connects through Neon's pooler, without automatic prepared statements. Concurrency is managed by Vercel. |
| [0012](0012-content-and-media.md) | Images go to private Vercel Blob storage, up to 4 MB |
| [0013](0013-supporting-libraries.md) | `vercel-blob` replaces `google-cloud-storage`. `@vercel/oidc` is added to `web`, and `certifi`, approved by the owner on 2026-12-25, to `api`. |
| [0014](0014-totp-second-factor.md) | The TOTP secret is a Vercel secret variable. Audit events replace secret access logs. |
| [0016](0016-public-repository.md) | Releases use release branches. Vercel cron replaces Cloud Scheduler. Images are not pushed or scanned. |

## Alternatives considered

- **Cloud Run with Neon:** close to free and keeps the Google Cloud design. It still needs a billing card and has no hard spending limit.
- **One Vercel project with Services:** connects `web` to a private `api` directly, and is simpler. It is in beta, and it releases both applications together, which contradicts [ADR-0002](0002-modular-monolith-in-a-monorepo.md). It is the fallback if deployment protection does not work as documented.
- **Supabase:** pauses a free project after a week without activity.
- **Neon Object Storage:** more space, but it shares the transfer limit that would also suspend the database.
- **Replacing FastAPI with Next.js alone:** fewer parts, but abandons the approved architecture.
- **Releasing with a Vercel token in GitHub Actions:** allows automatic rollback, but stores a long-lived credential that can control the account.

## Consequences

- The monthly cost is zero. A custom domain would add a yearly fee.
- The first visit after a quiet period is slower while the database wakes.
- Three accounts can now take over the site: GitHub, Vercel and Neon. Each needs strong multi-factor authentication.
- The project no longer demonstrates Google Cloud or Terraform.
- Moving away means running the containers elsewhere, restoring an export and replacing the storage adapter.

## Sources

[Hobby plan](https://vercel.com/docs/plans/hobby), [Vercel terms](https://vercel.com/legal/terms), [deployment protection](https://vercel.com/docs/deployment-protection), [Trusted Sources](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/trusted-sources), [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing), [function limits](https://vercel.com/docs/functions/limitations) and [Neon plans](https://neon.com/docs/introduction/plans), read on 2026-12-25.
