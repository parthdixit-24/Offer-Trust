# OfferTrust 3.0 — Security Audit

## Assessment Scope
Defensive security review of authentication, authorization, session management, encryption, file upload handling, OAuth, and public privacy on `http://localhost:3000`.

## Findings & Remediations

- **[FIXED — Medium] Cross-Origin API Writes** (`proxy.ts`): Unsafe API methods now reject mismatched `Origin` or cross-site Fetch Metadata before route handlers execute. Unit and signed-in browser tests cover the rejection.
- **[FIXED — High] Vault Folder Move IDOR** (`app/api/vault/[id]/route.ts`): Enforced target folder ownership & scope check before updating `folderId`.
- **[FIXED — High] Cross-Organization Membership IDOR** (`app/api/organizations/route.ts`): Enforced `organizationId` scoping on `UPDATE_MEMBERSHIP`.
- **[FIXED — Medium] TOTP 2FA Login Enforcement** (`app/api/auth/login/route.ts`): Enforced 6-digit TOTP verification when `user.twoFactorEnabled === true`.
- **[VERIFIED — Pass] Public Verification PII Redaction** (`/api/verify/public`): Confirmed candidate name, email, phone, and CTC are never returned.
- **[VERIFIED — Pass] Executable Upload Rejection** (`lib/vault-storage.ts`): Confirmed `.exe` / `MZ` PE headers are rejected.
- **[VERIFIED — Pass] Atomic One-Time Consent & Share Enforcement**: Concurrent `Promise.all` tests confirmed exactly 1 access succeeds.

## Remaining Security Limitations (Informational)
1. **Malware Scanning**: ClamAV/antivirus scanning is not bundled locally; files are validated via magic bytes and stored outside `public/`.
2. **Local Database**: SQLite (`dev.db`) is used locally; PostgreSQL 16 (`docker-compose.yml`) is recommended for production concurrency.
3. **Google OAuth Credentials**: Unconfigured in local `.env` (`BLOCKED` for live Google login; configuration notice verified).
4. **Rate Limiter Storage**: In-memory sliding-window rate limiter resets on server restart; Redis-backed rate limiting is recommended for multi-instance production.
