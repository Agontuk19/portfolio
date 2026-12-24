# ADR-0007: Python type and boundary checking

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

Type safety and explicit module boundaries are required principles. Ruff can require annotations to exist, but it does not verify them or enforce layered imports.

## Decision

Add two development-only dependencies, run locally and in CI, and failing the build on any violation:

- **mypy** in strict mode, with the Pydantic plugin.
- **import-linter** with these contracts:

| Contract | Rule |
| --- | --- |
| Layers | In every module, `presentation` and `infrastructure` may import `application`, which may import `domain`. Never the reverse. |
| Framework-free core | `domain` and `application` never import FastAPI, Starlette or SQLAlchemy. `domain` also never imports Pydantic. |
| Presentation isolation | `presentation` never directly imports `infrastructure`. The indirect path through `dependencies.py` is allowed. |
| Module graph | Modules import each other only through `public.py`, and only along the [approved graph](../architecture/backend-architecture.md#modules). |
| Shared kernel | `shared` never imports `modules`. |

## Alternatives considered

- **Pyright:** fast, with excellent editor support. mypy is preferred because it runs under uv without a Node.js runtime and has a Pydantic plugin.
- **Custom import tests in Pytest:** no dependency, but we would maintain an import analyzer.
- **Review only:** boundaries erode quietly.

## Consequences

- Violations fail CI instead of depending on a reviewer noticing.
- Neither tool reaches production.
- Libraries without types need stubs or a narrow, explained exception.
- A new module or module dependency requires updating both the contract and the graph.
