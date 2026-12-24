# Infrastructure

Google Cloud, managed with Terraform and deployed by GitHub Actions. Rationale: [ADR-0005](../decisions/0005-google-cloud-with-terraform.md), [ADR-0011](../decisions/0011-low-cost-private-deployment.md) and [ADR-0017](../decisions/0017-region-budget-and-entry-point.md). Nothing is provisioned yet.

## Topology

```mermaid
flowchart LR
    user[Browser] -->|HTTPS| web["Cloud Run: web<br/>public"]
    subgraph vpc [VPC]
        subnet["Subnet with<br/>Private Google Access"]
        sql[("Cloud SQL<br/>private address")]
    end
    web -->|all egress| subnet
    subnet -->|internal ingress and IAM| api["Cloud Run: api<br/>internal"]
    api -->|private egress| sql
    api --> gcs[("Cloud Storage<br/>private bucket")]
    jobs["Cloud Run jobs:<br/>migrate, task"] --> sql
```

Everything regional runs in `us-central1`. Secret Manager supplies secrets to `api` and the jobs. Cloud Scheduler starts the weekly `task` job. Artifact Registry supplies all images.

| Workload | Purpose | Image | Service account |
| --- | --- | --- | --- |
| `web` | Next.js, the only public service | web | `web` |
| `api` | FastAPI | api | `api` |
| `migrate` | Applies migrations during a release | api | `migrate` |
| `task` | Maintenance, and [provisioning the administrator](../security/security-architecture.md#provisioning-and-recovery) | api | `api` |

## Network

- One VPC, with one subnet of at least `/26` for Direct VPC egress.
- **`web` to `api`:** `web` routes all egress through the subnet. With Private Google Access, its calls to the `api` address count as internal traffic. `web` therefore has no route to the public internet and needs none. Fonts are downloaded at build time.
- **`api` to Cloud SQL:** a private address through private services access. `api` routes only private ranges through the VPC and reaches Google APIs normally.
- Cloud SQL has no public address and accepts only encrypted connections. Clients verify the server certificate authority.
- For occasional manual queries, the owner uses Cloud SQL Studio. Confirm in Phase 2 that it works with the private instance.
- There is no load balancer, Cloud NAT, VPC connector or bastion.

## Domain and HTTPS

- **Phases 2 to 6:** the HTTPS address and certificate provided by Cloud Run.
- **From Phase 7:** a global external Application Load Balancer with a Google-managed certificate for the custom domain.
- One canonical host is used. The alternative, with or without `www`, redirects permanently.
- `web` then accepts traffic only from the load balancer, which closes its direct address. HTTP redirects to HTTPS.
- Non-canonical and non-production addresses send `X-Robots-Tag: noindex`.

## Configuration

Initial values, adjusted by measurement:

| Setting | `web` | `api` |
| --- | --- | --- |
| CPU and memory | 1 CPU, 512 MiB | 1 CPU, 512 MiB |
| Instances | 0 to 2 | 0 to 2 |
| Concurrency | 40 | 16 |
| Request timeout | 30 s | 30 s |
| CPU | During requests only, with startup boost | During requests only, with startup boost |

The `web` client times out after 10 seconds, which allows for an `api` cold start. It retries reads once after a connection failure and never retries writes.

| Cloud SQL setting | Production |
| --- | --- |
| Version and edition | PostgreSQL 18, Enterprise |
| Tier | `db-f1-micro`, one zone |
| Storage | 10 GB SSD, automatic increase with a limit |
| Protection | Deletion protection, private address only |

### Database connections

Cloud Run scales out and PostgreSQL connections do not.

| Use | Connections |
| --- | --- |
| `api`: 2 instances × (3 pooled + 1 overflow) | 8 |
| Old and new revisions together during a release | 16 |
| `migrate` or `task` job | 1 |
| **Peak** | **17** |

Cloud SQL's documented default for this smallest memory size is 25 connections, some of which are reserved. Confirm the usable number in Phase 2. **Recalculate before changing instance counts, pool size or tier.**

## Environments

| Environment | Purpose | Data | Runs on |
| --- | --- | --- | --- |
| Development | Daily work | Synthetic seed data | Local machine, PostgreSQL in Docker, local folder for media |
| CI | Automated checks | Synthetic, disposable | GitHub Actions |
| Staging | Rehearsing risky changes | Synthetic | Own Google Cloud project |
| Production | Live site | Real | Own Google Cloud project |

- Staging and production use the same Terraform with different variables, and separate projects, state, secrets and identities.
- **Staging is used on demand.** Its database is stopped otherwise, so that mostly storage is billed. It is started by a manual workflow and stopped by the same workflow afterwards.
- Staging is required before: a migration that rewrites or removes data, a network, IAM or database change, a major framework upgrade, and the first launch.
- Staging allows only the owner's Google identity, through Cloud Run IAM.
- Production data is never copied elsewhere.
- Locally, `web` calls `api` without a Google identity token. Configuration permits this only when the environment is `local`.

## Terraform

```text
infra/terraform/
├── bootstrap/        State bucket and CI identity, applied once by the owner
├── modules/
│   └── platform/     The complete environment
└── environments/
    ├── staging/
    └── production/
```

- State lives in a versioned Cloud Storage bucket with public access prevented. State can contain sensitive values, so treat access to it as access to secrets.
- Terraform creates secret containers. Secret values are added outside Terraform and never appear in code, variables or state.
- Database users that need passwords are therefore created outside Terraform as a documented bootstrap step.
- Commit `.terraform.lock.hcl` and pin provider versions.
- CI checks format and validity only. The owner plans and applies locally, because workflow logs are [public](../decisions/0016-public-repository.md). The pull request describes the expected effect without identifiers.
- Changes made in the console are emergencies. Bring them back into Terraform immediately.
- **Ownership split:** Terraform owns service configuration and the deployment pipeline owns the image. Terraform ignores changes to the image field, otherwise each `apply` would roll back the latest release.

## Containers

- Multi-stage builds on minimal, pinned base images.
- Run as a non-root user and listen on `PORT`.
- Contain no secrets, development dependencies or environment-specific values.
- Handle `SIGTERM` and finish in-flight requests.
- Built once, deployed by digest. The commit SHA is a tag for people to read.
- The registry keeps the 10 most recent images and those in use.

## CI/CD

Pull requests run the [required checks](../development/development-workflow.md#continuous-integration). A merge to `main` releases the parts that changed:

```mermaid
flowchart LR
    merge[Merge to main] --> checks[Checks]
    checks --> approve[Owner approval]
    approve --> build[Build, push, scan]
    build --> migrate["Migrate<br/>api only"]
    migrate --> deploy[Deploy revision]
    deploy --> probe[Startup probe]
    probe --> smoke[Smoke test via web]
    smoke -->|fails| rollback[Restore previous revision]
```

- Path filters keep releases independent. A change to one application does not deploy the other. A contract change checks both.
- If a feature needs both, `api` goes first.
- The startup probe of `api` calls `/health/ready`, so a revision that cannot reach the database never receives traffic. The liveness probe calls `/health/live`.
- **Approval** is a required review on the protected `production` environment, which accepts only `main`. It comes before the image is pushed, because Google Cloud trusts only that environment. Checks before approval build the image without pushing it.
- A critical finding in the image scan stops the release.
- Until Phase 7, a new `web` revision is deployed without traffic and tested at its own address first. Afterwards the load balancer closes that address, so `web` relies on its startup probe and the smoke test after traffic moves, as `api` does.
- `api` is never tested directly, because GitHub cannot reach it. It is tested through `web` right after traffic moves.
- Smoke tests in production are read-only.
- **Rollback** routes traffic to the previous revision. It does not reverse migrations, which is why schema changes stay [backward compatible](backend-architecture.md#migrations).
- Workflows from forks need the owner's approval, and have no secrets or cloud identity.
- Only released images are pushed and scanned, since each scan is charged.
- Recurring work does not use GitHub schedules, which stop after 60 days without activity in a public repository. Cloud Scheduler runs `task` for [data retention](database.md#retention).

## Identity

- GitHub Actions authenticates through Workload Identity Federation, restricted to this repository's immutable ID and the protected `production` environment, which accepts only `main`. Service account keys are never created.
- The default Compute Engine service account is not used.

| Identity | May |
| --- | --- |
| `web` | Invoke `api`. Nothing else. |
| `api` | Read its own secrets, and read, create and delete objects in the media bucket |
| `migrate` | Read its own secret |
| `deploy` | Push images, deploy the services and jobs, run `migrate`, act as their service accounts. No direct access to secret values. |
| `scheduler` | Start the `task` job with its default maintenance command. It cannot change the command. |

Terraform and administrator provisioning need broader rights, so the owner runs them with their own identity.

## Storage

| Bucket | Access | Protection |
| --- | --- | --- |
| Media | `api` only | Public access prevented, soft delete for 30 days |
| Terraform state | Owner only | Public access prevented, versioned |

Media reaches visitors through `web`, as decided in [ADR-0012](../decisions/0012-content-and-media.md).

## Backup and recovery

Targets: lose at most 24 hours of data, restore within 4 hours.

- Daily automated backups are kept for 7 days. Point-in-time recovery is enabled in production and normally does much better than the target.
- Take an on-demand backup before a destructive migration.
- Deleted media can be recovered for 30 days. A database restore may need the matching media restored too.
- Code, configuration and Terraform are recovered from Git. Secrets can be regenerated.
- **Before launch, and yearly, restore a backup** to a temporary instance, verify it, record the time taken and delete the instance. This procedure becomes a runbook.
- Backups live in the same Google Cloud project. Deletion of the project would lose them. Before launch, the owner decides whether to keep a periodic encrypted export elsewhere, recorded in the runbook.

## Observability

- Applications write structured JSON logs to standard output, with severity and trace.
- Logs are kept for the default 30 days.
- An uptime check requests the public site every 15 minutes. It also keeps instances warmer, which is a side effect and not a guarantee.

| Alert | Condition | First action |
| --- | --- | --- |
| Site down | Uptime check fails from several regions | Check the latest release, then roll back |
| Server errors | Sustained 5xx responses | Inspect error logs |
| Database pressure | Storage, memory or connections above 80% | Check queries, then consider the next tier |
| Login attack | Total login failures exceed the limit | Review logs |
| Password compromised | Any [second-factor notification](../security/security-architecture.md#account-level-throttling) | If it was not the owner, provision again |
| Unexpected secret access | A secret read by an identity other than its known readers | Treat it as an incident |
| Account changed | `admin_account_set` logged | If unexpected, treat it as an incident |
| Contact message | `contact_message_received` logged | Open the dashboard |
| Failed job | `migrate` or `task` fails | Read the job log |

Alerts go to the owner by email and never include personal data. Confirm current Cloud Monitoring charges for alerting before creating them, and combine conditions if they are significant.

## Cost

Approximate list prices for a US region, excluding tax. **They must be confirmed with the pricing calculator before provisioning.**

| Item | Monthly USD |
| --- | --- |
| Cloud SQL `db-f1-micro`, storage and backups | 10 to 12 |
| Cloud Run, both services | 0 to 2 at low traffic |
| Registry, secrets, storage, logs | 0 to 2 |
| Image scanning | 0.26 for each released image |
| Cloud Scheduler, one job | 0 |
| Staging when stopped | About 2 |
| Load balancer, from Phase 7 | 18 or more |

- A budget alert is created before anything else: 25 USD, raised to 50 USD in Phase 7. It notifies and does not stop spending. Instance limits do.
- **Shared-core databases have no SLA.** Move to the next tier when memory stays above 80%, when connections run short, or when database latency breaks the [latency requirement](../product/requirements.md#non-functional-requirements).
- Set a minimum of one `web` instance only if measured cold starts harm visitors.
