# ADR-0020: Alerts without new services

- **Status:** Accepted. The owner delegated technical decisions on 2026-12-26, including this one.
- **Date:** 2026-12-26

Resolves OQ-6, notifications and uptime.

## Context

The [free hosting](0018-free-hosting.md) plans keep logs for one hour and cannot raise alerts. The owner should learn of an outage and of suspicious sign-ins, without a monthly fee.

## Decision

- **Suspicious sign-ins and new messages** appear in the dashboard. The events listed in [account-level throttling](../security/security-architecture.md#account-level-throttling) are shown first, right after sign-in.
- **Outages** are found by a scheduled GitHub Actions workflow that requests the home page. GitHub emails the owner when it fails. The page comes from a cache that lasts a day, so the check does not keep the database awake.
- No email service and no uptime monitor are added.

## Alternatives considered

- **Free email service and uptime monitor,** as OQ-6 recommended: faster and more precise alerts. It adds two accounts, a key to protect and two companies that learn when someone signs in, for a site with one user.
- **Sign-in alerts through GitHub as well:** the repository is public, so a failed run would tell an attacker that they were noticed.

## Consequences

- An attacker who knows the password is noticed only when the owner next opens the dashboard. The second factor and the delay still stop them, and that is why this is acceptable.
- GitHub may start scheduled runs late, and switches them off after 60 days without activity in the repository.
- Revisit this if messages need a quick answer, or if a suspicious sign-in is noticed too late.
