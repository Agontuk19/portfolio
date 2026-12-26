# Architecture Decision Records

An ADR records one significant decision, its context and its consequences. Unresolved matters live in [open questions](open-questions.md).

## Index

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-modular-monolith-in-a-monorepo.md) | Modular monolith in a monorepo | Accepted |
| [0003](0003-frontend-stack.md) | Frontend stack | Accepted |
| [0004](0004-backend-stack-and-clean-architecture.md) | Backend stack and pragmatic Clean Architecture | Accepted |
| [0005](0005-google-cloud-with-terraform.md) | Google Cloud managed with Terraform | Superseded by 0018 |
| [0006](0006-browser-to-api-communication.md) | Browser reaches the API through Next.js | Accepted, amended by 0018 |
| [0007](0007-python-type-and-boundary-checking.md) | Python type and boundary checking | Accepted |
| [0008](0008-generated-api-types.md) | Generate TypeScript types from OpenAPI | Accepted |
| [0009](0009-database-access-mode.md) | Synchronous database access with psycopg 3 | Accepted, amended by 0018 |
| [0010](0010-owner-authentication.md) | Owner authentication with server-managed sessions | Accepted, amended by 0014 |
| [0011](0011-low-cost-private-deployment.md) | Low-cost private deployment | Superseded by 0018 |
| [0012](0012-content-and-media.md) | Markdown content and proxied media | Accepted, partly superseded by 0015, amended by 0018 |
| [0013](0013-supporting-libraries.md) | Supporting libraries | Accepted, amended by 0018 |
| [0014](0014-totp-second-factor.md) | TOTP second factor | Accepted, amended by 0018 |
| [0015](0015-editable-home-and-about.md) | Editable Home and About content | Accepted |
| [0016](0016-public-repository.md) | Public repository | Accepted, amended by 0018 |
| [0017](0017-region-budget-and-entry-point.md) | Region, budget and production entry point | Superseded by 0018 |
| [0018](0018-free-hosting.md) | Free hosting on Vercel and Neon | Accepted |
| [0019](0019-github-activity.md) | GitHub activity on the home page | Accepted |
| [0020](0020-alerts-without-new-services.md) | Alerts without new services | Accepted |
| [0021](0021-counting-visitors.md) | Counting visitors without tracking them | Accepted |
| [0022](0022-encrypted-exports.md) | Encrypted exports on the owner's machine | Accepted |

## When to write one

Write an ADR when a decision adds or replaces a technology, changes a module or deployment boundary, affects security, is costly to reverse or departs from an existing ADR. Routine implementation choices do not need one.

## Process

1. Copy [template.md](template.md) to `NNNN-short-title.md`, using the next number.
2. Set the status to **Proposed** and add it to the index.
3. The repository owner accepts or rejects it. **Claude may propose an ADR but never accepts one on its own.** Since 2026-12-26 the owner has delegated technical decisions to Claude, which records that in the status. Looks, accounts, payments and secrets stay with the owner.
4. Implement only after acceptance. Update affected documents in the same change.

| Status | Meaning |
| --- | --- |
| Proposed | Under discussion. Do not implement. |
| Accepted | In force. |
| Rejected | Declined. Kept for the reasoning. |
| Superseded | Replaced by a later ADR, which is linked. |

Do not rewrite the substance of an accepted ADR. Amend or supersede it with a new one and link both ways. Corrections of typos and links are fine.
