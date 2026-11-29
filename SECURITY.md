# OfferTrust Security & Privacy Architecture

## 1. Implemented Security Controls
- **Authentication**: `bcryptjs` password hashing, cryptographically random 256-bit session tokens stored as SHA-256 hashes in `Session`, `httpOnly` + `sameSite=lax` cookies, IP rate limiting, and 15-minute lockout after 5 failed login attempts.
- **Authorization**: Every sensitive API route calls `requireRole()` and verifies resource ownership or approved `OrganizationMembership` server-side.
- **Compensation Encryption**: `CompensationRecord` payloads are encrypted at rest with AES-256-GCM using a random 12-byte IV per record.
- **Consent Enforcement**:
  - Field-level `ConsentField` checks and expiration checks inside `prisma.$transaction`.
  - Atomic conditional `updateMany` prevents concurrent race conditions on `ONE_TIME` grants.
  - Sensitive compensation responses include `Cache-Control: no-store, private`.
  - Candidate account enumeration is prevented on consent request creation (returns generic `202` response).
- **Upload Security**:
  - Actual file magic-byte verification (`%PDF-`, PNG, JPEG) independent of file extension.
  - 10 MB size limit and sanitized randomized filenames.
  - Stored in `./storage/` outside `public/`, served only via authenticated `/api/offers/[id]/download`.
- **HTTP Security Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` configured in `next.config.ts`.

## 2. Threat Model & Mitigations
- **Tampered Offer PDFs**: Detected via SHA-256 PDF manifest mismatch and Ed25519 signature verification.
- **IDOR / Cross-Tenant Leakage**: Mitigated by server-side ownership checks (`uploadedByUserId`, `candidateId`, `organizationId`).
- **Unauthorized Admin Access**: Public admin registration is disabled; `/login/admin` and `/api/audit`, `/api/organizations` (review), `/api/fraud/[id]` enforce `PLATFORM_ADMIN` role.
- **Prompt / Script Injection via PDFs**: Extracted document text is treated strictly as untrusted data; no PDF JavaScript is executed.

## 3. Production Deployment Requirements
Before deploying to production:
1. Set `DEMO_MODE="false"` and `NEXT_PUBLIC_DEMO_MODE="false"`.
2. Switch `prisma/schema.prisma` to PostgreSQL and run `npx prisma migrate deploy`.
3. Provide strong, unique `SESSION_SECRET`, `ENCRYPTION_KEY` (64-char hex), and out-of-band Ed25519 keys (`SIGNING_PRIVATE_KEY`, `SIGNING_PUBLIC_KEY`).
4. Enforce HTTPS termination at reverse proxy/load balancer.
5. Integrate antivirus/malware scanning (e.g., ClamAV) on the upload pipeline.
