# Runbook: Hosting Setup

How to create the production environment from nothing, and the settings that exist only in a dashboard. The design is in [infrastructure](../architecture/infrastructure.md).

**Status:** followed on 2026-12-25 for the first release, and corrected where it was wrong. The rollback was rehearsed the same day.

**Rules:** never add a payment method. Never paste a password, code or database address into a chat, an issue or a commit.

## 1. Neon project

Create a project with these values:

| Setting | Value |
| --- | --- |
| Name | `portfolio` |
| PostgreSQL version | 18 |
| Region | AWS Asia Pacific (Singapore) |
| Database name | Any. Neon's default, `neondb`, works. |

Then open Branches → `production` → Computes → Edit and set both the minimum and maximum size to 0.25 CU. The default range uses the free allowance up to eight times faster.

## 2. Vercel projects

Import the GitHub repository twice, giving Vercel access to this repository only:

| Setting | API | Website |
| --- | --- | --- |
| Project name | `portfolio-api` | `portfolio-web` |
| Root directory | `apps/api` | `apps/web` |

Add no environment variables yet. Vercel deploys at once, and that first deployment is expected to fail or show an error.

The project names matter: releases recognize them in the results that Vercel reports.

## 3. Settings in both Vercel projects

Vercel accepts only a production branch that exists, so create both from `main` first. Creating them from any other branch would block later releases.

```bash
git fetch origin
git push origin origin/main:refs/heads/release/api origin/main:refs/heads/release/web
```

| Where | Setting |
| --- | --- |
| Settings → Environments → Production → Branch Tracking | `release/api` or `release/web` |
| Settings → Build and Deployment → Root Directory → Skip deployment | Disabled. Vercel may otherwise skip a release that contains several commits. |

## 4. Protect the API

In `portfolio-api`, under Settings → Deployment Protection:

1. Set Vercel Authentication to **All Deployments** and save.
2. Under Trusted Sources → Vercel Projects, add `portfolio-web`. Keep only the rule **production → production**.
3. Leave shareable links, exceptions and automation bypass unused.

In `portfolio-web`, check that Settings → Security → Secure Backend Access with OIDC Federation is on.

## 5. Production configuration

Each project has a production address ending in `vercel.app` under Settings → Domains. The API may have none until its first successful deployment. If so, add a free one there with **Add Existing**. Choose a good one for the website, because visitors will see it, and copy both exactly. Similar addresses belong to other people. Do not use the generated address that contains the team name: Vercel tells search engines to ignore it.

| Where | Name | Value |
| --- | --- | --- |
| Vercel `portfolio-api`, production only | `PORTFOLIO_ENVIRONMENT` | `production` |
| Vercel `portfolio-web`, production only | `API_BASE_URL` | `https://` and the API address |
| Vercel `portfolio-web`, production only | `GITHUB_LOGIN` | Your GitHub account name |
| Vercel `portfolio-web`, production only, **sensitive** | `GITHUB_TOKEN` | A fine-grained token from GitHub → Settings → Developer settings → Personal access tokens, with **Public repositories** access and no permissions. Give it an expiry date and note it, because the GitHub section disappears when the token expires. |
| Vercel `portfolio-web`, production only | `GOOGLE_SITE_VERIFICATION` | Optional. From [Google Search Console](#11-google-search-console) |

In Vercel, **Environment Variables** is an entry in the project's own menu, not in its Settings. A changed variable takes effect with the next deployment, so **Redeploy** the project if none is due.

In GitHub, under Settings → Environments, create `production`:

1. Turn on **Required reviewers** and add yourself. Leave "Prevent self-review" off.
2. Turn off "Allow administrators to bypass configured protection rules", then select **Save protection rules**.
3. Under Deployment branches and tags, allow only `main`.

Then, under Settings → Secrets and variables → Actions:

| Kind | Name | Value |
| --- | --- | --- |
| Repository variable | `PRODUCTION_WEB_URL` | `https://` and the website address |
| Repository secret | `PRODUCTION_API_URL` | `https://` and the API address. Not a credential, only kept out of public logs. |

## 6. Database roles

Open two pages first: the environment variables of `portfolio-api` in Vercel, and the `production` environment in GitHub. Then, on macOS, from the repository root:

```bash
uv run --project apps/api python -m portfolio_api.tasks create-database-roles
```

Paste the connection string from Neon's **Connect** button when asked. The command creates the two [database roles](../architecture/database.md#database-roles) and puts one address at a time on the clipboard:

| Address | Save as |
| --- | --- |
| API | Vercel `portfolio-api`: **secret** variable `PORTFOLIO_DATABASE_URL`, production only |
| Migration | GitHub `production` environment: secret `MIGRATION_DATABASE_URL` |

Use an environment secret, not a repository secret, for the migration address.

## 7. Image store

In Vercel, under Storage → **Create** → **Blob**, create a store named `portfolio-media` with access **Private** and region **Singapore (sin1)**. Neither can change later.

On the store's **Projects** tab, select **Connect to Project**, choose `portfolio-api` and production only, and leave **Add a read-write token env var to this connection** off. Never connect `portfolio-web`. Vercel adds `BLOB_STORE_ID` for the API, which uses short-lived OIDC tokens. **Redeploy** `portfolio-api` afterwards.

The store's long-lived `BLOB_READ_WRITE_TOKEN` is only for the import command on your machine. Copy it from the store's page when the command asks, under `.env.local` → **Show secret**, and never save it anywhere else. Vercel recommends **Revoke Token** there. Do not revoke it while the import command is in use.

## 8. Protect the release branches

In GitHub, under Settings → Rules → Rulesets, create an active branch ruleset `Protect releases` for `release/*`, with **Restrict deletions** and **Block force pushes**. Reopen it afterwards to check that both rules were saved.

## 9. First release

1. Merge to `main`, or run the **Release** workflow by hand from the Actions tab.
2. Open the waiting run, choose **Review deployments** and approve `production`.
3. The run migrates the database, deploys both projects and runs the smoke test.
4. The first release with content needs the [image store](#7-image-store) beforehand. Afterwards, run **Update content** from the [routine tasks](#routine-tasks). Until then the website shows only a welcome.

If Vercel answers with its earlier failed deployment instead of building, choose **Redeploy** in Vercel, then re-run the failed job.

## 10. Administrator account

**Status:** written for Phase 4 and tried locally, not yet followed in production.

**Do this before releasing sign-in for the first time.** The API does not start in production without these secrets, so that release would fail and leave the previous version running.

Open the environment variables of `portfolio-api` in Vercel. Then, on macOS, from the repository root:

```bash
uv run --project apps/api python -m portfolio_api.tasks set-admin-account --production
```

1. Choose the email address and a password of at least 15 characters, made by a password manager.
2. Add the key it shows to an authenticator app on **two** devices, and enter a code from each.
3. The command puts one secret at a time on the clipboard. Save each as a **secret** variable of `portfolio-api`, production only, under the name it gives: `PORTFOLIO_TOTP_SECRET`, `PORTFOLIO_ADDRESS_HASH_KEY` and `CRON_SECRET`.
4. Leave the command open, release, and press Enter when the release has finished.
5. Paste the connection string from Neon's **Connect** button. The command creates the account.

If the password or a device is lost, or the key may be known to someone else, run it again with `--reset`. Only `PORTFOLIO_TOTP_SECRET` changes then, and **Redeploy** replaces the release in step 4. Afterwards, delete the older deployments, because they still hold the old key. The reasons are in [provisioning and recovery](../security/security-architecture.md#provisioning-and-recovery).

## 11. Google Search Console

**Status:** written on 2026-12-30, not yet followed in production.

1. In [Search Console](https://search.google.com/search-console), add a property of the kind **URL prefix** with the website's address. The kind **Domain** needs a domain of your own.
2. Under **HTML tag**, copy the tag. Save it as `GOOGLE_SITE_VERIFICATION` in Vercel `portfolio-web`, production only. The whole tag and its `content` alone both work. It is public, not a secret.
3. Release, or **Redeploy** `portfolio-web`, then choose **Verify**. Keep the variable, because Google checks it again from time to time.
4. Under **Sitemaps**, submit `sitemap.xml`.
5. Under **URL inspection**, enter the website's address and choose **Request indexing**.

## Routine tasks

| Task | How |
| --- | --- |
| Release | Merge to `main`, then approve the run. Reject a waiting run that a newer one replaces. |
| Roll back | Vercel project → Deployments → **⋯** on the previous deployment → **Instant Rollback**. Only that one is available. Afterwards, the smoke test's version check fails until the rollback is undone. |
| Release again after a rollback | First choose **⋯** → **Promote** on the newest deployment. Until then Vercel builds releases without making them live. |
| Retry a failed deployment | **Redeploy** in Vercel, then re-run the failed job in GitHub |
| Replace the database passwords | Repeat step 6, then **Redeploy** `portfolio-api`. The API cannot reach the database in between. |
| Back up, weekly | Follow [backup and recovery](backup-and-recovery.md) |
| Uptime emails | GitHub emails when the **Uptime** workflow fails. It switches the schedule off after 60 days without activity in the repository. Turn it on again under **Actions** → **Uptime**. |
| Check protection | Run `.github/scripts/smoke-test.sh` with `WEB_URL` and `API_URL` set |
| Update content | Release first if the file needs a new migration. Then, from the repository root, run `uv run --project apps/api python -m portfolio_api.tasks import-content content/<file>.json --production` and paste two values when asked: the connection string from Neon's **Connect** button, because Vercel never shows the saved one again, and the [image store's token](#7-image-store). The command prints what it imported. The website caches API data for a day, so [clear its cache](#clearing-the-website-cache) to show the change at once. See [content files](../development/development-workflow.md#content-files). |

## Clearing the website cache

Used for the first content import on 2026-12-26. [Vercel's documentation](https://vercel.com/docs/data-cache) describes the caches.

1. In `portfolio-web`, open **CDN** → **Caches**.
2. Under **Purge cache**, select **All content**, and as the layer **Runtime and Data Cache**.
3. Select **Purge** and confirm. The next visit reads the current content.
