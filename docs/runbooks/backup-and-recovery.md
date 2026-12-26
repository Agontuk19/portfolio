# Backup and Recovery

What to do every week, and what to do when something is lost. The reasons are in [ADR-0022](../decisions/0022-encrypted-exports.md) and [infrastructure](../architecture/infrastructure.md#backup-and-recovery).

**Rehearsed on 2026-12-26** on a local PostgreSQL 18 with made-up content: everything was deleted, then a new database with production's two roles was restored from an export and a new account signed in. Export, check and restore took under 5 seconds together, for 107 rows and 25 files. Not yet rehearsed against Neon and Vercel, where most of the time goes to the steps by hand.

Run every command from the repository root. Docker must be running for the check.

## Every week

```bash
uv run --project apps/api python -m portfolio_api.tasks export-content --production
```

It asks for the connection string from Neon's **Connect** button, the [image store's token](hosting-setup.md#7-image-store) and a passphrase. Keep the passphrase in the password manager. The file goes to `Portfolio backups` in the home folder, never into the repository. The dashboard shows the date of the last one.

## Check an export

After the first export, and once a year:

```bash
uv run --project apps/api python -m portfolio_api.tasks check-export "<file>"
```

It restores the file into a temporary local database, compares every table, reports the time and deletes the database.

## Restore after a loss

First consider Neon's own restore, which reaches back 6 hours and keeps everything, including the account.

1. Create an empty database in Neon, then repeat [step 6](hosting-setup.md#6-database-roles) for its roles and addresses.
2. Release. This creates the tables.
3. Run `uv run --project apps/api python -m portfolio_api.tasks restore-export "<file>" --production`. It refuses a database that already has content.
4. [Create the account](hosting-setup.md#10-administrator-account) with `--reset`.
5. [Clear the website cache](hosting-setup.md#clearing-the-website-cache), then check the pages and sign in.

## Lost password or device

Run the [account command](hosting-setup.md#10-administrator-account) with `--reset`. It replaces the password and the second factor, and ends every session. The [recovery table](../security/security-architecture.md#provisioning-and-recovery) says when this is needed.
