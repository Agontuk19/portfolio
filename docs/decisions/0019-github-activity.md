# ADR-0019: GitHub activity on the home page

- **Status:** Accepted
- **Date:** 2026-12-25

## Context

The owner approved a home page design with a section showing a year of public GitHub contributions, in the site's colours. The data belongs to GitHub, so the site must fetch it. This is the first outside service the site reads from, and it needs a credential.

## Decision

- `web` reads the contribution calendar from GitHub's official GraphQL API, on the server, with plain `fetch`. No library is added.
- It authenticates with a fine-grained personal access token that has no repository access and no permissions, so it can read only public data. The token is a sensitive Vercel variable of `web`, `GITHUB_TOKEN`. The account name is the server variable `GITHUB_LOGIN`.
- The response is cached for a day, like other public reads. Only the dates and counts reach the page, as server-rendered SVG with no client JavaScript.
- The section is secondary content: if the variables are missing or GitHub fails, the page renders without it and the failure is logged without the token.
- Nothing about visitors is sent to GitHub.
- The code lives in `lib/github`, marked server-only, beside `lib/api`. `api` is not involved, because the data is neither portfolio content nor stored.

## Alternatives considered

- **Read the public profile page:** needs no token, but parses an undocumented page that GitHub can change at any time.
- **REST events API:** covers only the last 90 days and 300 events, not a year.
- **Fetch in `api`:** adds a hop and a second place holding the token, for data `api` neither stores nor checks.
- **Snapshot at build time:** goes stale between releases, and the build must not depend on outside services.

## Consequences

- One more secret. A fine-grained token expires after at most a year, so it joins the yearly secret rotation. An expired token hides the section until it is replaced.
- GitHub's rate limit is far above one request a day per instance.
- The section shows public activity only. Private contributions appear only if the owner enables that on their GitHub profile.
- Revisit if GitHub changes the API or its terms, or if the section is dropped.
