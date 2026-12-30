# Security Architecture

The security design for this system. [Security standards](security-standards.md) holds the general rules every change must follow. The main references are the OWASP Cheat Sheets for [password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [multi-factor authentication](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html), [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) and [file upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

## What we protect

| Asset | Main threats | Main controls |
| --- | --- | --- |
| Dashboard | Password guessing, stolen session, CSRF, stored XSS | Argon2id, TOTP, throttling, opaque sessions, origin checks, CSP |
| Contact messages | Unauthorized reading, spam, over-retention | Session check, rate limits, 12-month deletion |
| Site integrity | Injection, compromised dependency | Safe rendering, bound queries, pinned builds |
| Availability and free allowances | Request floods, expensive operations | Caching, size limits, rate limits |

## Layers

1. **Entry:** `web` is the only public service. HTTPS only.
2. **Service identity:** Vercel refuses every request to `api` that does not carry the short-lived identity of `web`. The address of `api` is reachable from the internet, so this check is essential.
3. **Session:** `api` validates the administrator's session on every administrative request.
4. **Data:** encrypted connections, and a database role that cannot change the schema.

No layer trusts that the one before it worked. In particular, a check in `web` improves navigation, but `api` makes the authorization decision.

## Authentication

### Lifecycle

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next.js
    participant A as FastAPI
    participant D as PostgreSQL
    B->>W: Submit email, password and code
    W->>W: Verify origin
    W->>A: POST /auth/login with client address
    A->>D: Check and count attempts
    A->>A: Verify Argon2id hash
    A->>D: Lock account, apply delay, check and claim code
    A->>D: Store SHA-256 of a new token
    A-->>W: Token and expiry
    W-->>B: Set HttpOnly cookie
    B->>W: Open dashboard with cookie
    W->>A: Request with bearer token
    A->>D: Look up hash, check expiry
    A-->>W: Data or 401
```

### Provisioning and recovery

There is one administrator and no public way to create, enroll or recover an account. No default credentials exist: until provisioning is complete, every sign-in fails.

1. **Locally,** the owner runs a [command](../runbooks/hosting-setup.md#10-administrator-account) that prompts for the email address and password, creates a random 160-bit TOTP secret and shows it once. The owner adds it to **two devices** they control. The command continues only after a valid code from each, entered in turn.
2. The owner saves the TOTP secret in the `api` project as a Vercel secret variable for production only, then releases `api` again. `api` refuses to start in a cloud environment without it.
3. The command prompts for the production database address and creates the account with the Argon2id hash. If an account exists, it stops unless told explicitly to reset, which replaces the email and password and ends every session.
4. The owner signs in to confirm.

The plaintext password never leaves the machine. The command writes no secret to disk or shell history. The first time, it also creates the key for hashing addresses and `CRON_SECRET`.

| Situation | Action |
| --- | --- |
| Password forgotten | Steps 1 to 4 with reset. This also replaces the TOTP secret. |
| One device broken or replaced, but never out of the owner's control | Sign in with the other. Provision again when convenient, to restore two devices. |
| One device lost or stolen | Sign in with the other if needed, then provision again promptly. The lost device still holds the secret. |
| Both devices unavailable | Steps 1 to 4 with reset |
| TOTP secret possibly exposed | The same, immediately. Changing only the password is not enough. |

Do not keep the only backup of the TOTP secret in the password manager that holds the password: one breach would expose both factors.

**Never roll `api` back to a deployment from before the reset,** because a rollback restores the old TOTP secret. Release forward instead. For the same reason, delete the deployments from before a reset. The command records `admin_account_set`, so an unexpected reset is visible in the dashboard.

**Three accounts are the root of trust.** Anyone who controls one of them can take over the site:

| Account | Why |
| --- | --- |
| Vercel | Holds the secrets and runs the code |
| Neon | Holds all data, including the account |
| GitHub | Releases the code that runs with access to the secrets |

Each must use strong multi-factor authentication, a passkey where offered, with recovery codes stored offline. Signing in to Vercel or Neon through GitHub makes GitHub the key to all three, so protect it first. Protection of `main` and approval of releases are part of authentication security.

### Passwords

- 15 to 128 characters, any characters, no composition or expiry rules. A password manager is expected.
- Rejected if it matches the email address or site name.
- **Argon2id** with 19 MiB memory, 2 iterations and parallelism 1, the OWASP baseline. It takes about 20 ms on a developer machine. Measure it on the deployed instance in Phase 4, and raise it if verification stays under about 500 ms.
- After a successful login, rehash if the parameters have changed.
- At most two hashes run at once per instance. Further attempts get 503, which limits memory and CPU abuse.
- When the email is unknown, verify against a dummy hash so that timing reveals nothing.

### Sessions

| Property | Value |
| --- | --- |
| Token | 32 random bytes from the operating system, base64url encoded |
| Stored as | SHA-256 hash. A fast hash is suitable because the token is random. |
| Idle limit | 60 minutes |
| Absolute limit | 12 hours |
| Cookie | `__Host-session`; `Secure`; `HttpOnly`; `SameSite=Strict`; `Path=/`; expires with the session |

- The limits are longer than OWASP's typical ranges for sensitive systems because the owner writes long articles. The dashboard has one user and no financial data.
- A session is created only after both factors pass. Every login creates a new token, which prevents session fixation. A token is never accepted in a URL.
- FastAPI enforces both limits. The cookie's expiry is only a convenience.
- Logout deletes the row and the cookie. A password change deletes all sessions except the current one.
- When a session expires during editing, the form keeps its content and asks the owner to sign in again. It does not store drafts in browser storage.
- For local HTTP development only, the cookie is named `session` and is not `Secure`. Configuration outside local development rejects this.

### Second factor

| Property | Value |
| --- | --- |
| Algorithm | TOTP, RFC 6238: SHA-1, 6 digits, 30 seconds |
| Accepted steps | Current and one previous |
| Reuse | Refused. The accepted step must be newer than `last_totp_step`. |
| Secret | 160 random bits, in a Vercel secret variable |
| Required for | Sign-in, and changing the password |

- Always perform the password check, even if the code is wrong, and then return one generic failure. Neither the response nor its timing should reveal which factor failed.
- With pyotp, check the current and previous steps separately, each with a window of zero. Its own `valid_window=1` would also accept the next step.
- Claim the time step only when both factors are correct, so that a wrong password does not use up a valid code.
- Never log or return the code or secret.
- A correct password with a wrong code suggests that the password is known to someone else. It is logged distinctly, notifies the owner and leads to [throttling](#account-level-throttling).
- No configuration disables the second factor. Development and CI use a fixed, published test secret that cloud environments reject at startup.
- TOTP does not stop a phishing page that relays codes in real time. Checking the address and using a password manager remain important.

### Account-level throttling

This limits guessing from many addresses by someone who already has the password. The reasoning and the options compared are in [ADR-0014](../decisions/0014-totp-second-factor.md#account-level-throttling).

| Consecutive wrong codes with a correct password | Delay |
| --- | --- |
| 1 to 4 | None |
| 5 | 1 minute |
| 6 | 5 minutes |
| 7 or more | 15 minutes, the maximum |

In one transaction, after the password is verified:

1. Lock the account row. If the last failure is over 24 hours old, treat the count as zero.
2. If the delay after the last failure has not passed, refuse. Change nothing, so the delay is not extended.
3. If the code is valid and unused, claim its step, reset the count and create the session.
4. Otherwise, add one to the count and record the time.

- A refusal in step 2 does the same work and returns the same answer as a wrong code, even if the code was right.
- After any failed sign-in, the page always adds: "If your details are correct, wait 15 minutes and try again." This helps the owner without revealing that a delay is active.
- Wrong passwords never affect this count.
- Password changes use the same check and count.

| Notification to the owner | Meaning |
| --- | --- |
| Third wrong code with a correct password within an hour | The password may be known to someone else |
| First delay of 5 minutes or more | Guessing continues. Provision again. |
| Successful sign-in after three or more wrong codes | If it was not the owner, treat it as an incident |

These are audit events, shown prominently after sign-in. They are not sent anywhere else ([ADR-0020](../decisions/0020-alerts-without-new-services.md)). Notifications contain no address or credential.

## Authorization

- Administrative routes share one parent router that requires a session. Tests list every route and fail if one outside the explicit public list accepts an unauthenticated request.
- Ownership checks compare a record's owner with the caller. Here every record belongs to the only administrator, so a valid session is the full check. If a second user is ever added, this must be redesigned first.
- Public queries filter on `published` in the repository, not in the handler or the frontend. A draft returns 404, never 403.
- `web` checks for a session on every dashboard page, Server Action and administrative Route Handler, not only in shared layout or proxy code.
- Dashboard pages and responses are `Cache-Control: no-store`. Personalized requests never use the shared data cache.

## CSRF

Cookies reach only `web`, so protection belongs there:

1. `SameSite=Strict` keeps the cookie off cross-site requests.
2. Server Actions accept only `POST`, and Next.js compares `Origin` with the host. If a proxy is added, configure allowed origins explicitly.
3. State-changing Route Handlers check that `Origin` matches the requested host, as Next.js does, and reject a missing one.

FastAPI does not read cookies, so it cannot be a CSRF target. Separate CSRF tokens would add little and are not used. Login and contact forms use the same origin checks.

## CORS

FastAPI and Next.js send no CORS headers, so browsers deny cross-origin reads. Do not install CORS middleware. A need for it means [ADR-0006](../decisions/0006-browser-to-api-communication.md) has been abandoned.

## Rate limiting

Counters live in PostgreSQL, because instances share no memory. They use fixed windows and an atomic upsert.

| Scope | Limit | When exceeded |
| --- | --- | --- |
| Login, per address | 5 failures in 15 minutes | 429 |
| Login, total | 50 failures in 1 hour | **Audit event only** |
| Login, wrong codes with a correct password | [Progressive](#account-level-throttling) | Delay of up to 15 minutes, with the generic 401 |
| Password change | 5 failures in 15 minutes | 429 |
| Contact, per address | 5 in 1 hour | 429 |
| Contact, total | 100 in 24 hours | 429 and audit event |
| Page views, per address | 120 in 1 minute | 429, ignored by the page |

- **The total login limit never blocks.** With one account, blocking would let anyone lock the owner out. The password length, hashing cost and second factor make distributed guessing impractical. The delay for wrong codes is safe because only someone with the password can cause it.
- A wrong code counts the same as a wrong password. Count a login attempt before verifying anything, so that parallel guesses cannot pass together. A success clears that address's counter.
- Store an HMAC of the address with a secret key, not the address. For IPv6, use the /64 prefix.
- If counters cannot be read, reject login and contact requests. Drop page views silently.
- **Client address:** `web` reads `X-Forwarded-For`, which Vercel overwrites, so a visitor cannot forge it. Verify this in Phase 4, before the first rate limit relies on it. It would no longer hold behind another proxy or on another host.
- These limits do not stop a volumetric attack. Vercel mitigates common ones, and its attack mode can be switched on by hand. A flood could still use up the free allowance and pause the site, but cannot create a bill.

## Input validation

- FastAPI validates everything according to the [API contract](../architecture/api-contract.md#validation). Checks in the frontend are for convenience.
- Database constraints are the last line of defense.
- `web` validates identifiers and slugs before placing them in an API path.

## SQL injection

- All queries use SQLAlchemy expressions or bound parameters. String-built SQL is forbidden, including in migrations that handle data.
- Sort fields map from an allowlist to columns. User input is never a column name.
- Escape wildcards in `LIKE` patterns.

## XSS

- React escapes output by default, and `dangerouslySetInnerHTML` is not used for content.
- Markdown is rendered without raw HTML. Links allow `https`, `http`, `mailto` and relative addresses. Images allow only `/media/` paths.
- Contact messages are shown as plain text, never as Markdown or HTML. They are the only text a stranger can place in the dashboard, so a test must cover this.
- Structured data in a script element is serialized with `<` escaped.
- The Content Security Policy limits the damage if one of these fails.

## Security headers

Set by `web` on all responses:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | See below |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`, after the domain is confirmed. Start with a short value. |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | Camera, microphone, geolocation and payment disabled |
| `Cross-Origin-Opener-Policy` | `same-origin` |

```text
default-src 'none';
script-src 'self' 'nonce-{random}' 'strict-dynamic';
style-src 'self' 'nonce-{random}';
style-src-attr 'unsafe-inline';
img-src 'self' data:;
font-src 'self';
connect-src 'self';
form-action 'self';
base-uri 'none';
frame-ancestors 'none'
```

- The nonce is new for every response, so pages render dynamically. [Frontend architecture](../architecture/frontend-architecture.md#rendering-and-caching) accounts for this.
- Prefetched pages carry the policy too, because a browser may show the copy it fetched.
- Inline style attributes are allowed because Next.js images and syntax highlighting use them. Inline scripts are not.
- Development needs a looser policy for hot reloading. Production tests check the real one.

## Contact form

The form is the only anonymous write that stores text.

- Validation, rate limits and a honeypot, as above. No third-party CAPTCHA, which would add tracking. Reconsider if spam gets through.
- The response is the same whether or not a message was discarded as spam.
- Nothing is sent to the submitted address, so the form cannot be used to send mail to others.
- The dashboard shows the number of unread messages. Any outside notification contains no message content.
- The dashboard shows links in messages as text.

## File uploads

Only the owner can upload, but the files are still untrusted.

1. `web` checks the session, origin and declared size.
2. `api` enforces 4 MB while reading, not by trusting the header.
3. It identifies the type by decoding the image, and accepts only JPEG, PNG and WebP. SVG is refused.
4. It rejects images over 40 megapixels before decoding all pixels.
5. It scales the longest side to at most 2,560 pixels and re-encodes to WebP, which removes metadata such as location.
6. It stores the result in a private store, named by a hash of its content, so that the same file is stored once. Visitors see only the random ID of the record.
7. `web` serves it with the stored type and `nosniff`.

One image is processed at a time per instance, to bound memory. An image's address is unguessable but not secret: anyone who has it can view it, even if the post is a draft. Copies in the CDN or a browser can outlive a deleted image.

### The resume

The one document is the owner's resume, a PDF. The owner approved this exception to images-only on 2026-12-25. It arrives only through the owner's import command, never through an upload endpoint.

1. `api` accepts at most 5 MB, and only a file that starts with the PDF signature and ends with its end marker.
2. Its file name becomes part of a response header, so it is limited to letters, digits, `.`, `-` and `_`, ending in `.pdf`.
3. It is stored unchanged, under a name derived from its content, in the same private store. The owner controls what it says, including its metadata.
4. `web` serves it as `application/pdf`, with `nosniff` and `Content-Disposition: inline`. It is not sandboxed with a policy header, because browsers' PDF viewers then refuse to show it.

Anything in the resume is public. The owner chose to publish it with a phone number.

## Secrets

| Secret | Kept in | Used by |
| --- | --- | --- |
| Database address for `portfolio_api` | Vercel, `api` project | `api` |
| Rate limit HMAC key | Vercel, `api` project | `api` |
| TOTP secret | Vercel, `api` project | `api` |
| `CRON_SECRET` | Vercel, `api` project | Vercel cron and `api` |
| Database address for `portfolio_migrate` | GitHub `production` environment | Migration step |

- All are Vercel secret variables or GitHub environment secrets, which cannot be read back. They are never set for preview deployments, and staging has its own.
- `web` holds no secret. Its identity comes from the platform.
- The owner's provisioning and export commands prompt for the database address and never store it.
- Replace the TOTP secret only through [provisioning](#provisioning-and-recovery).
- Rotate database passwords, the HMAC key and `CRON_SECRET` yearly and after any suspected exposure. A new value takes effect at the next release.

## Audit logging

Vercel keeps logs for one hour, so security and content events are stored in the `audit_events` table. They are also written to the log.

| Event | Fields |
| --- | --- |
| `login_succeeded` | Hashed address, and whether it followed three or more wrong codes |
| `login_throttled`, `second_factor_throttled` | Hashed address |
| `login_failed` | Hashed address, and whether the password or the code failed |
| `logout`, `password_changed`, `admin_account_set` | |
| `content_published`, `content_unpublished`, `content_deleted` | Type and ID |
| `profile_updated` | |
| `contact_message_received`, `contact_message_deleted` | ID |
| `media_uploaded`, `media_deleted` | ID |
| `export_completed`, `export_restored` | |
| `maintenance_completed` | |

- Events are kept for 90 days and shown in the dashboard.
- Throttled attempts are recorded once per address and window, so a flood cannot fill the table.
- The write happens in its own transaction, so a failed operation is still recorded.
- **Limits:** `api` can delete these rows, so an attacker who controls the application or Neon could hide their actions. Reads of secrets are not recorded by the free plan. Vercel's activity log and GitHub's security log show changes made in those accounts.

Never log passwords, one-time codes, tokens, cookies, email addresses, plain IP addresses or message content. Database errors are logged without the values of the statement. The platform's own request logs do contain visitor addresses, and the privacy notice says so.

## Verification

| Control | How it is proven |
| --- | --- |
| Every administrative route needs a session | Automated test over all routes |
| Drafts stay private | API tests for every public endpoint |
| Expiry, logout and revocation | API tests with a controlled clock |
| Both factors are required | API tests for each missing, wrong and expired factor, with identical responses |
| One-time codes work once | Integration test with concurrent use of one code |
| No unsafe provisioning | Tests that the job refuses to overwrite silently and that the test secret is rejected in the cloud |
| Account-level delay | Tests with a controlled clock for each step, expiry, reset and concurrent guesses, and proof that wrong passwords never cause it |
| Throttling | Integration tests, including concurrent attempts |
| CSRF | Tests with foreign and missing origins |
| Script injection | Component tests with hostile Markdown. Messages get theirs with the contact form. |
| CSP and headers | Playwright tests against a production build |
| Hostile uploads | Tests with disguised, oversized and malformed files |
| `api` refuses anonymous requests on every address | Checked in Phase 2, and by the smoke test after each release |

## Security reviews

### 2026-12-26, before the first release with sign-in

Covered: every rule in this document against the code, dependencies, secrets in the tree and in Git history, workflows, and attacks on a local production build. The attacks tried missing and foreign origins, forged cookies and headers, bypasses of the proxy, path traversal, malformed input, and calls without a session. None gave access or changed data. Four weaknesses were found and fixed, each with a test:

| Finding | Risk | Fix |
| --- | --- | --- |
| Unusual characters or huge page numbers caused server errors, which logged the values of the failed statement | Low | Refused as invalid input. Database errors no longer contain values. |
| A page requested with a prefetch header arrived without the Content Security Policy | Low | Every page carries it |
| A malformed session cookie caused an error that repeated it in the log | Low | Ignored, like no cookie |
| The unused image resizer was open to anyone | Low | Switched off in Next.js. Vercel's own still resizes the site's images, in a fixed set of sizes. Accepted, because it cannot create a bill |

Accepted: **CVE-2026-137940** in Pillow 13.0.0, which had no fixed release. It needs `ImageMath`, which we never use, and an image in TIFF format, which we refuse. Update as soon as a fix is released, and review this by 2027-01-31.

Still to be checked on the live site: the visitor's address, the daily cleanup through the API's protection, and the time that password hashing takes.
