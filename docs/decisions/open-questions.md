# Open Questions

Decisions only the repository owner can make. When one is resolved, record it in an ADR if it meets the [criteria](README.md#when-to-write-one), then remove it here. Identifiers are not reused.

**OQ-6 is the only question to answer before Phase 4.**

| ID | Question | Needed before | Default if unanswered |
| --- | --- | --- | --- |
| [OQ-6](#oq-6-notifications-and-uptime) | Notifications and uptime | Phase 4 | Dashboard only |
| [OQ-4](#oq-4-license) | License | Nothing is blocked | No license: others may read the code, but have no general right to reuse it |

## OQ-6: Notifications and uptime

The free hosting plans cannot raise alerts. Without an outside service, the owner sees suspicious sign-ins and new messages only when opening the dashboard, and learns of an outage only by visiting the site.

**Recommendation:** choose a free email service and a free uptime monitor at the start of Phase 4, after comparing current plans. Each adds a third party, so messages must contain no personal data. The uptime check must request a page that does not use the database.

## OQ-4: License

The repository is [public](0016-public-repository.md). This is a legal choice rather than an architectural one.

**Recommendation:** the MIT license for code, with an explicit statement that written content, images and personal branding are not covered. Until a license is chosen, the README states that all rights are reserved.
