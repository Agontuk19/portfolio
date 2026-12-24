# ADR-0016: Public repository

- **Status:** Accepted; amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

## Context

The owner decided that the GitHub repository will be public. Everything in it, including history, issues and workflow logs, is then readable by anyone, and anyone can open a pull request from a fork. In return, protected environments with required reviewers, secret scanning, push protection and CodeQL are available without a paid plan.

## Decision

**Content**
- Security never depends on the repository being private. Architecture and security documents may be published.
- Secrets, personal data, real contact messages, unpublished content and account or project identifiers are never committed. Identifiers live in GitHub environment variables.
- Commits use a GitHub `noreply` address, because author addresses are public and permanent.

**Pull requests from forks**
- Workflows for all external contributors need the owner's approval to run.
- They use `pull_request` with a read-only token, no secrets and no cloud identity. `pull_request_target` and self-hosted runners are not used.

**Releases**
- Deployment runs in a protected `production` environment that accepts only `main` and requires the owner's review. Self-review is allowed, because there is one maintainer.
- Google Cloud trusts only this repository's immutable ID together with that environment.

**Logs**
- Terraform plans are not run in CI, because plans expose configuration in public logs. CI checks format and validity. The owner plans and applies locally. The `plan` identity is therefore not needed.
- Workflows never print configuration, database output or application logs.

**Scheduled work**
- **Cloud Scheduler** runs the weekly maintenance job. GitHub disables scheduled workflows in public repositories after 60 days without activity, which would silently stop the deletion of personal data.

**Scanning**
- GitHub secret scanning with push protection, Dependabot and CodeQL, plus Artifact Registry image scanning from Phase 2.

## Alternatives considered

- **Private repository:** hides the code, but required reviewers are not available for private repositories on GitHub's Free, Pro or Team plans.
- **GitHub schedule with a reminder to re-enable it:** no new service, but privacy retention would depend on someone noticing.
- **Third-party scanners:** capable, but the built-in tools cover the need.

## Consequences

- The project can serve as evidence of engineering work.
- A pushed secret must be treated as compromised at once, even if removed seconds later.
- Cloud Scheduler is a new service. One job is within its free tier of three.
- Reviewing a fork's pull request includes reading its workflow and dependency changes before approving a run.
- The license is still the owner's choice: [OQ-4](open-questions.md#oq-4-license).
