# OfferTrust

**Verify. Store. Share. Trust.**

> Built for **Hack2Skill Prompt Wars 2026**  
> **Product Domain**: Recruitment Technology, Recruitment Trust, Document Verification and Fraud Prevention

---

## Problem Statement
Build a secure platform where candidates, HR professionals, and companies can upload, verify, and access recruitment offer information. The solution must detect fake or duplicate offer letters, enable consent-based sharing of verified compensation details, and maintain a transparent, accountable ecosystem through fraud reporting and a blacklist mechanism backed by verified evidence.

## Proposed Solution & Target Personas
OfferTrust acts as a privacy-first cryptographic intermediary between:
1. **College Students & Job Seekers** — verify offer letters, spot payment scams, and manage recruitment deadlines.
2. **Working Professionals** — store compensation records in an encrypted vault and share only selected fields with explicit consent.
3. **HR Professionals & Recruiters** — issue Ed25519-signed QR offer letters and request candidate-approved compensation checks.
4. **Companies & Organization Administrators** — manage verified corporate domains, HR approvals, and organization storage.
5. **Authorized Platform Fraud Investigators** — review company applications, inspect hashed fraud evidence, and govern the Trust Registry.

## Core Features
- **Offer Verification & Fraud Engine** (`services/verification-pipeline.ts`): PDF text extraction (`unpdf`), local OCR (`tesseract.js`), SHA-256 manifest matching, Ed25519 signature validation, 4-level duplicate detection, and deterministic explainable risk scoring (0–100).
- **OfferTrust Smart Assistant** (`services/smart-assistant.ts`): Rule-driven contextual decision-support engine querying live database state to surface prioritized, role-specific next actions without scoring candidate employability.
- **Consent-Based Compensation Vault** (`services/consent-enforcer.ts`): AES-256-GCM encrypted records with field-level, time-bound, and atomic one-time HR access + instant revocation.
- **OfferTrust Secure Vault** (`lib/vault-storage.ts`, `services/vault-service.ts`): Role-scoped encrypted document management (Candidate 1 GB, Company 5 GB) with `local` and `s3`/MinIO backends, magic-byte validation, and revocable sharing (`/share/[token]`).
- **Evidence-Backed Trust Registry** (`app/api/registry/route.ts`, `/registry`): Public non-PII registry requiring an associated fraud case with reviewed evidence or an investigation decision, plus formal appeals.
- **Smart Ecosystem**: Digital Career Passport (`/passport/[token]`), Smart Offer Comparison (`/dashboard/candidate/compare`), Scam Check (`/dashboard/candidate/scam-check`), Verified Company Directory (`/companies`), Recruitment Timeline with `.ics` export, and Personal Security Center (TOTP 2FA & session revocation).
- **Optional External Integration**: Google OAuth 2.0 / OIDC (`lib/google-oauth.ts`) with PKCE S256, `state`, `nonce`, and JWKS verification (requires `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`; see [GOOGLE_AUTH_SETUP.md](./GOOGLE_AUTH_SETUP.md)).

## System Architecture

```mermaid
flowchart TD
    Users["Candidates • HR • Companies • Platform Admins"] --> UI["Next.js 16 App Router UI & Role Portals"]
    UI --> Auth["Auth & RBAC (Session Cookies, Google OIDC, TOTP 2FA)"]
    Auth --> API["REST API Route Handlers + Zod Validation"]
    API --> Verify["Verification Engine (unpdf, Tesseract OCR, Duplicate, Risk Rules)"]
    API --> Assist["OfferTrust Smart Assistant (Contextual Rules)"]
    API --> Consent["Consent & Sharing Enforcer (Atomic One-Time & Field Filter)"]
    API --> Vault["Secure Vault (AES-256-GCM Local / S3 Storage)"]
    API --> Fraud["Fraud Cases & Trust Registry"]
    Verify & Assist & Consent & Vault & Fraud --> DB["Prisma ORM (SQLite Local / PostgreSQL 16)"]
    API --> Audit["SHA-256 Hash-Chained Audit Trail"]
```

## Technology Stack
- **Frontend**: Next.js 16.4.6 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Backend**: Next.js Route Handlers, Zod, Prisma ORM (`prisma/schema.prisma`)
- **Database**: SQLite (`dev.db`) for zero-dependency local evaluation; `docker-compose.yml` provided for PostgreSQL 16
- **Security & Docs**: Node `crypto` (Ed25519, AES-256-GCM, SHA-256), `bcryptjs`, `jose`, `pdf-lib`, `unpdf`, `tesseract.js`, `qrcode`, `@aws-sdk/client-s3`
- **Testing**: Vitest (unit & integration), Playwright (desktop & mobile E2E)

## Verification Algorithm & Authenticity Rules
1. Validate file magic bytes (PDF/PNG/JPEG) and 10 MB limit; store outside `public/`.
2. Compute SHA-256 hash and extract text (`unpdf` or `tesseract.js` OCR).
3. Match against authoritative `Offer` & `OfferVersion` records and verify Ed25519 canonical signatures.
4. Run 4-level duplicate detection (exact SHA-256, normalized Jaccard similarity, offer reference, conflicting details) without leaking third-party PII.
5. Evaluate deterministic weighted risk rules (`0–100`) separately from `VerificationStatus`:
   - *A low risk score does not establish authenticity; an unregistered employer is marked `UNVERIFIED`, not fraudulent; duplicate uploads by the same candidate are not treated as fraud.*

## Getting Started (Reproducible Local Setup)
```bash
cp .env.example .env
npm install --legacy-peer-deps
npm run db:migrate
npm run db:seed
npm run build
npm run start
```
Open `http://localhost:3000`.

### Development Demo Accounts (`DEMO_MODE=true`)
- **Candidate**: `candidate@example.test` / `Demo@OfferTrust2026!`
- **HR Professional**: `hr@example.test` / `Demo@OfferTrust2026!`
- **Company Admin**: `company@example.test` / `Demo@OfferTrust2026!`
- **Platform Admin**: `admin@example.test` / `Admin@OfferTrust2026!`

## Running Tests & Validation
```bash
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint
npm test              # Vitest unit & integration suites
npm run test:e2e      # Playwright desktop & mobile E2E suite (server on :3000)
npm run validate:repo # Repo size (< 7 MB), branch count, secret scan, docs check
```

## Assumptions & Known Limitations
- **Assumptions**: Issuers must be manually verified before issuing signed offers; risk scores are heuristic indicators (not statistical fraud probabilities); compensation sharing requires explicit candidate consent; registry entries require reviewed evidence.
- **Limitations**: Local mode uses SQLite (`dev.db`) and private filesystem storage (`./storage/vault`) without bundled ClamAV malware scanning; live Google OAuth sign-in is **BLOCKED** unless `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are configured; platform Ed25519 signatures are not government-certified DSCs.

## Documentation & Evaluation Links
- **Requirements Traceability**: [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md)
- **Evaluation Evidence Matrix**: [EVALUATION.md](./EVALUATION.md)
- **Submission Checklist**: [SUBMISSION_CHECKLIST.md](./SUBMISSION_CHECKLIST.md)
- **Testing & Accessibility**: [docs/TESTING.md](./docs/TESTING.md) • [docs/ACCESSIBILITY.md](./docs/ACCESSIBILITY.md)
- **Security & Setup Guides**: [SECURITY.md](./SECURITY.md) • [GOOGLE_AUTH_SETUP.md](./GOOGLE_AUTH_SETUP.md) • [VAULT_ARCHITECTURE.md](./VAULT_ARCHITECTURE.md) • [STORAGE_SETUP.md](./STORAGE_SETUP.md)
