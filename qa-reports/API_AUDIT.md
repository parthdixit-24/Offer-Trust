# OfferTrust 3.0 — Backend API Audit

All 33 API route handlers were audited for authentication, role-based authorization, resource ownership, organization isolation, and error handling.

| Endpoint | Auth & Role Guard | Ownership / Tenant Isolation | Status |
| :--- | :--- | :--- | :--- |
| `POST /api/auth/login`, `/logout`, `/me` | Rate-limited, lockout, TOTP 2FA | HTTP-only session token hash | **PASS** |
| `GET /api/auth/google/start`, `/callback`, `/unlink` | PKCE + state + nonce + JWKS | Blocks silent email merge & admin reg | **PASS** (Live OAuth **BLOCKED**) |
| `GET/POST /api/offers`, `/[id]`, `/download`, `/upload`, `/claim` | `requireRole()`, approved org check | `uploadedByUserId` / `organizationId` | **PASS** |
| `GET /api/verify/public` | Public + rate-limited | Strictly non-PII manifest fields | **PASS** |
| `GET/POST/PATCH /api/compensation`, `/api/consent`, `/api/consent/[id]` | `CANDIDATE` / `HR` | AES-256-GCM + atomic `ONE_TIME` | **PASS** |
| `GET/POST/PATCH/DELETE /api/vault`, `/api/vault/[id]` | `CANDIDATE` / `HR` / `COMPANY_ADMIN` | Folder ownership check (**FIXED**) + AES-256-GCM | **FIXED** |
| `GET/POST/PATCH /api/vault/shares`, `/api/vault/shares/[token]` | `requireAuth`, recipient email, password | Atomic `maxAccesses` + revocation | **PASS** |
| `GET/POST/PATCH /api/fraud`, `/api/fraud/[id]`, `/api/registry`, `/api/appeals` | `PLATFORM_ADMIN` for decisions | Evidence/decision gate before registry | **PASS** |
| `GET/PATCH /api/organizations` | `COMPANY_ADMIN` / `PLATFORM_ADMIN` | Membership org-scoped (**FIXED**) | **FIXED** |
| `GET /api/audit` | `PLATFORM_ADMIN` / `COMPANY_ADMIN` | Scoped + SHA-256 chain verifier | **PASS** |
| `GET/POST/PATCH /api/passport`, `/api/scam-check`, `/api/companies`, `/api/timeline`, `/api/security` | Role-scoped `requireRole()` | `userId` ownership enforced | **PASS** |
