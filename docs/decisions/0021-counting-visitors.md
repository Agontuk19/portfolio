# ADR-0021: Counting visitors without tracking them

- **Status:** Accepted. The owner delegated technical decisions on 2026-12-26, including this one.
- **Date:** 2026-12-26

## Context

The owner wants to see how many people visit, where they come from and what they read. The first plan counted views only, because counting people needs a way to tell them apart. The [security standards](../security/security-standards.md) require a decision on privacy and consent before any analytics.

## Decision

- The site counts visits itself, in the `insights` module. No other company receives data, and no script from elsewhere is loaded.
- **Only totals are kept:** views by day, page and general source, and visitors by day, country and kind of device.
- **People are told apart within one day only.** A keyed hash of the date, the address and the browser's name marks who was already counted. The date is part of it, so nobody can be followed from one day to the next. The daily cleanup deletes the hashes of earlier days.
- Nothing is stored in or read from the visitor's browser: no cookie and no identifier. Therefore the site shows no consent banner.
- The address, the browser's name and the referring page are never stored or logged.
- The owner is not counted while signed in, and neither are programs that identify themselves as such.

## Alternatives considered

- **Vercel Web Analytics:** less to build. The data stays at Vercel, the free plan limits it, and it loads another script.
- **A cookie or an identifier:** would recognize people who return on another day. It needs consent, and a portfolio does not need to know.
- **Views only,** as first planned: does not answer how many people came.

## Consequences

- Someone who visits on two days counts twice. People who share an address and the same browser count once. The page says how visitors are counted.
- For up to a day after it ends, the hashes are pseudonymous personal data. The key is a secret, and anyone who held both could test a guessed address.
- The page view request wakes the database, which costs [compute hours](../architecture/infrastructure.md#staying-within-the-compute-allowance). If the allowance runs short, reporting views is the first thing to switch off.
- The privacy notice planned with the contact form must describe this.
