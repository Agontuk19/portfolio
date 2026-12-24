# ADR-0008: Generate TypeScript types from OpenAPI

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

TypeScript and Pydantic are each type-safe, but nothing checks the HTTP boundary between them. Hand-written frontend types can drift without any build failing.

## Decision

Generate types with **openapi-typescript**, a development-only dependency that emits types and no runtime code. The fetch client in `apps/web/src/lib/api` stays small and hand-written.

| Artifact | Path | Committed |
| --- | --- | --- |
| OpenAPI document | `apps/api/openapi.json` | Yes |
| Generated types | `apps/web/src/lib/api/schema.gen.ts` | Yes |

The workflow is one command, created in Phase 1, with two steps:

1. Export the document by importing the FastAPI application, without starting a server or needing a database. Keys are sorted so that output is stable.
2. Generate the types with the version pinned in the lockfile.

CI runs the same command and fails if either file changes. Generated files are never edited by hand.

Operation IDs are explicit and stable, because they name the generated operations.

[API contract](../architecture/api-contract.md) is the design specification until an endpoint is implemented. From then on, the generated document is authoritative for its exact shape, and the two must agree.

## Alternatives considered

- **Hand-written types:** no tool, but drift is silent.
- **Full client generator:** less code to write, more generated runtime code to accept.
- **Runtime validation of responses in the frontend:** duplicates schemas and adds code.

## Consequences

- A breaking contract change becomes a TypeScript error in the same pull request.
- The application must be importable without side effects, which the coding standards already require.
- Types describe the contract at build time. They do not prove that the deployed backend matches, so the [compatibility rules](../architecture/system-overview.md#api-contract) still apply.
