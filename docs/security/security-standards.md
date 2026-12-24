# Security Standards

Mandatory for all code, infrastructure and workflows. The specific design for this system, including authentication, sessions, rate limits and headers, is in [security architecture](security-architecture.md). An exception needs an accepted [ADR](../decisions/README.md) stating the risk, the mitigation and a review date.

## Principles

- **Secure by default.** New endpoints, stores and services are private until deliberately exposed.
- **Least privilege.** Every identity gets only what it uses.
- **Untrusted input.** Validate everything that crosses a trust boundary, on the server.
- **Fail closed.** If a security check cannot complete, deny.
- **Collect less.** Data we do not store cannot leak.

## Trust boundaries

| Boundary | Main risks | Primary controls |
| --- | --- | --- |
| Browser → frontend | XSS, CSRF, abuse | Output encoding, CSP, origin checks, rate limits |
| Frontend → backend | Spoofed caller, forged identity | Service authentication, authorization in the backend |
| Backend → database | Injection, excess privilege | Bound parameters, restricted role |
| Backend → storage | Malicious files, public exposure | Upload validation, private by default |
| GitHub → production | Stolen credentials, compromised action | Protected environment, release branches, pinned actions |

## Secrets

- Never commit a secret, including in tests, examples, documentation or commit history.
- Production secrets live in Vercel secret variables and the protected GitHub environment. Local ones live in an ignored `.env` file.
- `.env.example` lists every variable with a harmless placeholder.
- Local and CI credentials are never valid in production.
- Never print secrets in logs, errors or build output.
- **If a secret is exposed, rotate it first**, then clean up. Deleting the commit is not a fix.

## Input and output

- Pydantic schemas validate all backend input with explicit types, lengths and ranges, and reject unknown fields.
- Use SQLAlchemy expressions or bound parameters. Never build SQL by joining strings.
- Do not use `dangerouslySetInnerHTML`. If rich text requires it, sanitize with a maintained library approved by ADR.
- Allow only expected schemes, such as `https:` and `mailto:`, in user-supplied links.
- Do not fetch user-supplied URLs from the server without an allowlist.
- Redirect only to relative paths or an allowlist.

## Authentication and authorization

- Follow the [authentication design](security-architecture.md#authentication) exactly. Do not add another mechanism without an ADR.
- The backend authorizes every protected operation. Hiding a control in the interface is not authorization.
- Endpoints are protected by default. Public ones are explicitly listed and tested.
- Never store a token in `localStorage`, put it in a URL or pass it to client-side code.
- Never add a way to bypass or disable the second factor, in any environment.
- Never write custom cryptography.

## Web protections

- HTTPS only outside local development.
- Do not weaken the [Content Security Policy](security-architecture.md#security-headers) to make a library work. Find another way or write an ADR.
- State-changing requests are never `GET` and always verify their origin.
- Do not add CORS headers.
- Interactive API documentation is disabled in production.

## Abuse prevention

- Set limits on request size, page size and timeouts.
- Rate limit every unauthenticated write and every credential check, using the shared counters.
- Trust a forwarded client address only as far as the known proxies.

## File uploads

- Every upload goes through the [upload pipeline](security-architecture.md#file-uploads). Never store or serve the original bytes.
- A new file type or size limit needs a security review.

## Personal data

- Before storing personal data, document what is stored, why, for how long and how it is deleted.
- Keep it out of logs, analytics, URLs and test fixtures.
- Analytics or third-party scripts need an ADR covering privacy and consent.

## Public repository

Everything committed, and every workflow log, is public and permanent ([ADR-0016](../decisions/0016-public-repository.md)).

- Never commit personal data, unpublished content, or cloud project and account identifiers.
- Commit with a GitHub `noreply` address.
- Never print configuration, plans, database output or application logs in a workflow.
- Read workflow, script and dependency changes before approving a run from a fork.
- Report vulnerabilities through GitHub's private reporting, described in `SECURITY.md` from Phase 1.

## Dependencies and supply chain

- Commit lockfiles and install from them without modification in CI.
- Follow the [dependency rules](../../CLAUDE.md#8-dependencies) before adding a package.
- Pin third-party GitHub Actions to a full commit SHA. Default workflow permissions to read-only.
- Never expose secrets to workflows triggered by forks, and never check out untrusted code in `pull_request_target`.
- Dependabot, CodeQL, and secret scanning with push protection are enabled. Container images are not published, so they are not scanned.
- Fix critical and high findings that are reachable before release. Document accepted ones with a reason and a review date.

## Hosting

- `api` is protected on every address. Never add a public route, shareable link, exception or bypass secret to it.
- No payment method is added to the hosting accounts.
- No long-lived hosting credential is stored in GitHub.
- Stores are private, without exception.
- Database connections are encrypted and verify the certificate. The API uses a role without schema privileges, never a role created in the Neon console.

## Review checklist

Answer these for every change:

- [ ] Does it add or widen a trust boundary, endpoint or permission?
- [ ] Is all input validated on the server, with limits?
- [ ] Is authorization enforced in the backend, with a test for denied access?
- [ ] Could secrets or personal data reach a log, error or client bundle?
- [ ] Are new dependencies and permissions justified?

## Incidents

1. **Contain:** rotate credentials, roll back or disable the affected surface.
2. **Assess:** use logs to establish what was reached and when. Preserve evidence.
3. **Fix:** correct the cause and add a regression test or control.
4. **Record:** write a short account and update this document if a rule was missing.
