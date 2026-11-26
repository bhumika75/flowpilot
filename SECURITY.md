# SECURITY.md — FlowPilot

## Measures taken

### Authentication
- Passwords hashed with **bcrypt, cost 12** — never stored or logged in plaintext.
- **JWT access tokens** (15 min) + **refresh tokens** (7 days) with rotation: every refresh consumes the old token and issues a new pair.
- **Reuse detection:** a replayed refresh token revokes *every* live session on that account (theft response).
- Refresh tokens stored **only as SHA-256 hashes** with a per-token `jti`; a DB leak cannot be replayed directly.
- Refresh sessions are garbage-collected by a MongoDB TTL index.
- Login/signup rate-limited (50 req / 15 min per IP) on top of a general API limiter.
- Disabled accounts (`isActive: false`) cannot log in or use any token.
- Password reset: 32-byte random token, **time-limited (30 min), single-use**, stored hashed; identical response whether or not the email exists (no account enumeration). Password change revokes all sessions.

### API
- `helmet` security headers, CORS restricted to the configured frontend origin.
- Central error handler — no stack traces or internals leak to clients.
- All request bodies validated with **zod** before touching the database.
- Admin routes protected by role check (`requireRole('admin')`), not just auth.
- Role/permission enforcement happens **on the server** (plan limits too — never trusted from the UI).

### Data
- Mongoose schemas with explicit enums/limits (no arbitrary field injection).
- Webhook authenticity verified with Stripe's signature check (`constructEvent`).

## Known gaps

1. **Refresh token in JS-readable storage** (body, not HttpOnly cookie) — XSS could steal it. Mitigated by rotation + reuse detection; proper fix is a `SameSite` cookie, deferred for the local/demo topology. See DECISIONS.md Decision 3.
2. **Email transport is mocked** (console log) — reset links are not actually delivered in the demo.
3. No CSRF tokens — accepted because the API is consumed via `Authorization: Bearer` headers (not cookies), so classic CSRF does not apply.
4. No 2FA / password complexity rules beyond length ≥ 8.
5. Crawler SSRF surface: the audit fetcher follows only `http/https` URLs and rejects private/loopback IP ranges, but a full egress allow-list is out of scope for this build.
