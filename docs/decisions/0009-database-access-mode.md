# ADR-0009: Synchronous database access with psycopg 3

- **Status:** Accepted; amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

## Context

SQLAlchemy 2.0 supports synchronous and asynchronous sessions. Changing mode later would touch every repository, use case and handler. Expected traffic is low, and requests are short database reads and writes.

## Decision

Use synchronous SQLAlchemy 2.0 sessions with **psycopg 3**. Alembic uses the same driver.

- Handlers that reach the database are declared with `def`, so FastAPI runs them in its thread pool.
- Each instance runs one Uvicorn process.
- Cloud Run concurrency is set to 16. The connection pool holds 3, with 1 overflow, and waits at most 5 seconds.
- A connection is held only while a request uses the database. Password hashing and image processing happen outside a transaction.
- Connections are checked before use, because Cloud SQL maintenance closes idle ones.

[Infrastructure](../architecture/infrastructure.md#database) shows the connection budget behind these numbers.

## Alternatives considered

- **Async SQLAlchemy with asyncpg:** better for many concurrent slow operations. It makes the whole call chain asynchronous, turns implicit lazy loading into runtime errors and complicates tests. The expected load does not justify that.
- **Async SQLAlchemy with psycopg 3:** the same trade-offs, with one driver for both modes.

## Consequences

- Simpler code, tests and debugging.
- Throughput per instance is bounded by the pool. That is ample here, and it protects a small database.
- A blocking call in an `async def` handler would stall the instance. Coding standards forbid it.
- Revisit if long-lived connections or heavy concurrent outbound I/O become requirements. psycopg 3 also supports async, so the driver could stay.
