# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

This is a long-term project with a small team and AI-assisted development. Reasoning that exists only in a conversation is lost, and later contributors may undo a decision without knowing why it was made.

## Decision

Record significant decisions as numbered Markdown files in `docs/decisions/`, following the process in the [index](README.md). Only the repository owner accepts them.

## Alternatives considered

- **External wiki:** drifts away from the code and is not reviewed with it.
- **Commit messages only:** hard to find and poor at recording rejected options.

## Consequences

Each significant decision costs a short document. In return, history is searchable and changes of direction are explicit.
