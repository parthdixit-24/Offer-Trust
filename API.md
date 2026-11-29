# OfferTrust REST API Reference

All protected endpoints require a valid HTTP-only `offertrust_session` cookie and enforce server-side role & ownership checks.

## Authentication
- `POST /api/auth/login` — Email/password login with optional `expectedRole`.
- `POST /api/auth/logout` — Revokes active session and clears cookie.
- `GET /api/auth/me` — Returns authenticated user profile, memberships, and CSRF token.
- `POST /api/auth/register/candidate` — Candidate registration.
- `POST /api/auth/register/hr` — HR registration (supports single-use `invitationToken`).
- `POST /api/auth/register/company` — Organization onboarding (`PENDING` verification).

## Offers & Verification
- `GET /api/offers` — Role-scoped list of offers and uploaded documents.
- `POST /api/offers` (`HR` in verified org) — Create Draft or sign & issue Offer PDF + QR.
- `POST /api/offers/upload` (`CANDIDATE`, `HR`, `COMPANY_ADMIN`) — Multipart upload, runs extraction, duplicate detection, and risk scoring.
- `GET /api/offers/[id]` — Ownership-checked document or offer details.
- `PATCH /api/offers/[id]` (`HR`, `COMPANY_ADMIN`) — `REVISE` (new version) or `REVOKE` (with reason).
- `GET /api/offers/[id]/download` — Authenticated file download (`Cache-Control: no-store`).
- `POST /api/offers/claim` (`CANDIDATE`) — Claim issued offer into Compensation Vault.
- `GET /api/verify/public?token=...` — Public non-PII verification lookup.
- `GET / POST / PATCH /api/verification-requests` — Candidate-to-HR issuer verification workflow.

## Compensation Vault & Consent
- `GET / POST /api/compensation` (`CANDIDATE`) — Read/add AES-256-GCM encrypted compensation records.
- `GET / POST /api/consent` — List scoped consent requests; HR creates non-enumerating consent request.
- `GET /api/consent/[id]` (`HR`) — Atomic consent-enforced retrieval of approved fields (`Cache-Control: no-store`).
- `PATCH /api/consent/[id]` (`CANDIDATE`) — `APPROVE` (all or selected fields), `REJECT`, or `REVOKE`.

## Fraud, Registry, Appeals & Governance
- `GET / POST /api/fraud` — Submit fraud report with optional evidence upload; list scoped cases.
- `PATCH /api/fraud/[id]` (`PLATFORM_ADMIN`) — Update case status & record justified decision.
- `GET /api/registry?q=...` — Public Trust Registry search (non-PII).
- `POST / PATCH /api/registry` (`PLATFORM_ADMIN`) — Publish or update evidence-backed registry entry.
- `GET / POST / PATCH /api/appeals` — Submit appeal on registry entry; admin reviews appeal.
- `GET / PATCH /api/organizations` — Admin org verification review; Company Admin HR invites & approvals.
- `GET / PATCH /api/notifications` — List & mark in-app notifications read.
- `GET /api/audit` (`PLATFORM_ADMIN`, `COMPANY_ADMIN`) — Audit logs + SHA-256 hash chain verification.
