# ADR-0014: TOTP second factor

- **Status:** Accepted; amended by [ADR-0018](0018-free-hosting.md)
- **Date:** 2026-12-23

Amends [ADR-0010](0010-owner-authentication.md), whose password hashing and session decisions stay in force. The owner approved this decision with a revised approach to account-level throttling, included below.

## Context

ADR-0010 accepted the risk of protecting the dashboard with a password alone and left a second factor open. The owner has now required multi-factor authentication with time-based one-time passwords (TOTP), and secure provisioning of the first administrator.

## Decision

- **Every sign-in needs the password and a TOTP code.** No setting disables this in any environment.
- **One step:** email, password and code are submitted together. A session exists only after both factors pass, so there is no partly authenticated state, and a failure does not reveal which factor was wrong.
- **Parameters:** RFC 6238 with SHA-1, 6 digits and 30 seconds, which every authenticator app supports. The current and previous steps are accepted.
- **Single use:** the database records the last accepted time step, and a code is accepted only if its step is newer.
- **Account-level throttling:** wrong codes entered with the correct password cause a short, progressive delay of at most 15 minutes. See [below](#account-level-throttling).
- **Secret storage:** the TOTP secret lives in Secret Manager, not in PostgreSQL. The server must be able to read it, so it cannot be hashed.
- **Provisioning:** the owner runs a local command that creates both factors and confirms them with a real code. A job then creates the account. There is no default account, setup page or enrollment endpoint.
- **Backup:** the secret is added to two devices the owner controls during provisioning.
- **Recovery:** losing the password, both devices, or control of one device means provisioning again. There are no recovery codes.
- **Detection:** reads of secrets are recorded through Secret Manager data access audit logs.

The complete procedure is in [security architecture](../security/security-architecture.md#provisioning-and-recovery).

### Account-level throttling

Per-address limits do not stop an attacker who has the password and many addresses. A thousand addresses could try about 20,000 codes an hour. With two valid codes in a million at any time, that is about a 4% chance of success each hour.

| Option | Guesses a day | Chance a day | Denial of service |
| --- | --- | --- | --- |
| Per-address limits only | Up to 480,000 | About 60% | None |
| One-hour lockout after 10 failures | 240 | 0.05% | Owner refused for up to an hour at a time |
| Permanent lockout | 10 | Negligible | Severe |
| Alerts only | Up to 480,000 | About 60% | None, but relies on a fast reaction |
| **Progressive delay, at most 15 minutes** | **About 100** | **0.02%** | **At most 15 minutes at a time** |

The progressive delay is both stronger and gentler than the fixed lockout first proposed, because it starts small and reaches its limit only under continued failure.

| Consecutive failures | Delay before the next code is considered |
| --- | --- |
| 1 to 4 | None |
| 5 | 1 minute |
| 6 | 5 minutes |
| 7 or more | 15 minutes |

- **Only a correct password counts.** Someone without it cannot delay the owner at all.
- Attempts during a delay are refused without extending it. The delay always ends.
- The count resets after a successful sign-in, after provisioning, or after 24 hours without a failure.
- The response is the same generic failure, so the delay does not confirm that the password was right.
- Existing sessions are not affected.

**Remaining exposure:** an attacker who has the password can keep triggering delays. The remedy is provisioning again, which works during a delay and ends the attack, because the stolen password stops working. The owner is notified at the third failure.

## Alternatives considered

- **Passkeys (WebAuthn):** resist phishing, which TOTP does not. They need more code, another library and a stable domain, which is still open. This is the preferred later upgrade.
- **Encrypted secret in PostgreSQL:** the usual choice for many users. It needs an encryption library and a key in Secret Manager anyway. With one account, storing the secret there directly is simpler and keeps both factors out of one database.
- **Two-step sign-in:** common, but adds a pending state to store, expire and protect.
- **Recovery codes:** useful when users cannot reach an administrator. Here the owner controls the infrastructure, so codes would only add another credential to protect.

## Consequences

- A stolen password or a stolen database is no longer enough to sign in.
- A phishing page that relays a code immediately can still succeed.
- `admin_users` gains two columns for throttling.
- Access to the Google Cloud project is equivalent to administrator access, because it allows provisioning. The owner's Google account must itself use strong multi-factor authentication.
- Replacing the TOTP secret requires a new `api` revision.
- `api` needs a TOTP library. See [ADR-0013](0013-supporting-libraries.md).
