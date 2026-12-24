# Coding Standards

Formatting belongs to Prettier and Ruff and is not debated in review. This document covers what tools cannot decide.

## All code

- Optimize for the reader. Prefer plain code to clever code.
- Name things by what they mean in the domain. Avoid `utils`, `helpers`, `manager` and `data`.
- Give each function and file one responsibility. Treat about 300 lines in a file, or 50 in a function, as a prompt to reconsider the split. It is not a limit to satisfy mechanically.
- Do not abstract until there are real repeated uses with the same reason to change.
- Make invalid states hard to represent. Use precise types over loose dictionaries, strings and flags.
- Handle errors where something useful can be done. Never swallow them.
- Comments explain why. Delete commented-out code.
- A `TODO` names a condition or issue that will resolve it.
- Suppressing a lint or type error requires the specific rule and a reason on the same line.
- No circular imports. Do not hide one with a local import: fix the boundary.

## Python

- Code passes mypy in strict mode. Annotate every function signature. Avoid `Any`. Where a library forces it, convert to a precise type at the boundary.
- Use modern syntax: `X | None`, `list[str]`, `Protocol` for ports.
- Domain types are frozen dataclasses unless identity and mutation are part of their meaning.
- Pydantic belongs at the edges: API schemas and configuration.
- Raise specific exceptions. Catch `Exception` only at a process or request boundary, and log it.
- Use timezone-aware datetimes. Pass in the clock when logic depends on the current time.
- Use the logger, never `print`.
- No import-time side effects such as opening connections or reading the environment.
- Do not call blocking I/O inside `async def`.

| Item | Convention |
| --- | --- |
| Modules, functions, variables | `snake_case` |
| Classes | `PascalCase` |
| Constants | `UPPER_SNAKE_CASE` |
| Tables | plural `snake_case` |
| Constraints and indexes | `pk_`, `fk_`, `uq_`, `ck_`, `ix_` from a metadata naming convention |

Layer rules are in [backend architecture](../architecture/backend-architecture.md#hard-rules).

## TypeScript and React

- `strict` stays on, with `noUncheckedIndexedAccess`.
- No `any`. Use `unknown` and narrow it. Avoid non-null `!` and type assertions, which bypass the checker.
- Model variants as discriminated unions, not sets of optional fields.
- Use named exports, except where Next.js requires a default.
- Use the `@/` alias across directories and relative paths within a feature.
- Derive values during render. Use effects only to synchronize with something outside React.
- Use stable identifiers as list keys, not array indexes.
- Do not add `memo`, `useMemo` or `useCallback` without a measured reason.
- Await promises or handle their rejection.

| Item | Convention |
| --- | --- |
| Files and directories | `kebab-case` |
| Components and types | `PascalCase` |
| Functions, variables, hooks | `camelCase` |

Component and data rules are in [frontend architecture](../architecture/frontend-architecture.md).

## SQL and migrations

- One logical change per migration, with a descriptive name.
- Index for known queries, and say which query in the migration when it is not obvious.
- Consider locks before altering a populated table.

## Terraform

- Use `snake_case` names, typed variables with descriptions, and `for_each` over `count` for collections.
- Create a module only for real reuse.
- Mark sensitive values as sensitive, and remember that they still appear in state.
