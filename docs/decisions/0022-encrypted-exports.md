# ADR-0022: Encrypted exports on the owner's machine

- **Status:** Accepted. The owner delegated technical decisions on 2026-12-26, including this one.
- **Date:** 2026-12-26

## Context

The [free hosting](0018-free-hosting.md) has no scheduled backups, so the owner makes a weekly export. The file holds unpublished content and, later, messages from visitors. It must be useless to anyone who finds it, easy to make on a Mac, and proven to restore.

## Decision

- One command, `export-content`, writes the database's content and every stored file into one encrypted file outside the repository. It reads the file back before reporting success, and keeps the four newest production exports.
- The file is encrypted with **AES-256-GCM**. The key comes from a passphrase of at least 15 characters through **scrypt** (n = 2^17, r = 8, p = 1). Both come from the `cryptography` package. We own only the order of the calls and the file's header.
- `cryptography` is a **development** dependency. Only the owner's machine needs it, so it is never deployed.
- Accounts, sessions, rate limits, audit events and visitor hashes are **left out**. After a restore the owner provisions a new account, so an old export never contains a way to sign in.
- `check-export` restores into a temporary local database and compares every table. `restore-export` accepts only an empty, migrated database.

## Alternatives considered

- **`pg_dump` with `age` or `gpg`:** well proven, but needs two more programs on the owner's machine, matching the server's version, and does not cover the images.
- **An encrypted disk image:** specific to macOS, and does not cover making the export.
- **Exports in GitHub Actions:** artifacts of a public repository are public.

## Consequences

- A lost passphrase makes the exports useless. Keep it in the password manager.
- Visitor statistics and audit events do not survive the loss of the database.
- A new table must be listed as exported or left out. A test fails otherwise.
