# OfferTrust — Quality Assurance & Security Audit Report

**Audit Date**: 2026-11-29  
**Application**: OfferTrust — Verify Offers. Build Trust. (Hack2Skill Prompt Wars 2026)

---

## 1. Implemented Features & Coverage
- **Public Experience**: Landing page (`/`), Role-Selection Modal on Login & Get Started, Quick Verification widget, Public Verification Passport (`/verify/[token]`), Public Trust Registry (`/registry`), Security & Technology architecture page (`/security`), Privacy Policy, Terms of Use, and Scam Awareness Center (`/help`).
- **Authentication & RBAC**: Dedicated login & registration flows for Candidate, HR Professional, Company Admin, and Platform Admin (no public admin registration). `bcryptjs` password hashing, HTTP-only cookies, SHA-256 hashed session tokens, rate limiting, and 5-attempt account lockout.
- **Offer Verification & Fraud Engine**:
  - Magic-byte file validation (PDF, PNG, JPEG up to 10 MB) stored outside `public/`.
  - PDF text extraction (`unpdf`) and local image OCR (`tesseract.js`).
  - Ed25519 digital signature verification & SHA-256 PDF manifest binding.
  - 4-level duplicate & conflict detection (`EXISTING_UPLOAD`, `PROBABLE_DUPLICATE`, `CONFLICTING_OFFER_RECORD`, `MANUAL_REVIEW_REQUIRED`).
  - Deterministic weighted risk rules (0–100) decoupled from `VerificationStatus`.
- **Consent-Based Compensation Vault**: AES-256-GCM encrypted records, private offer comparison calculator, field-level consent checkboxes (never pre-selected), atomic one-time/time-bound enforcement, immediate revocation, and `Cache-Control: no-store, private`.
- **Fraud Reporting, Trust Registry & Audit Trail**: Evidence-hashed fraud cases, mandatory evidence/decision check before Trust Registry publication, formal appeals, and SHA-256 hash-chained audit logs.

---

## 2. Automated Test & Build Results
| Check | Command | Result | Scope |
| :--- | :--- | :--- | :--- |
| **ESLint** | `npm run lint` | **Passed (0 errors)** | 1 minor warning on `window.location.assign("/")` in `DashboardShell.tsx` |
| **Unit Tests** | `npm test` (`tests/unit/core.test.ts`) | **8/8 Passed** | INR totals, AES-256-GCM, Ed25519 signatures, magic bytes, text normalization, Jaccard similarity, field extraction, risk rules, consent filtering |
| **Integration Tests** | `npm test` (`tests/integration/workflows.test.ts`) | **3/3 Passed** | All 6 synthetic demo PDFs (`01`–`06`), concurrent one-time consent race, expired/revoked/cross-org consent, SHA-256 audit hash chain |
| **TypeScript & Build** | `npm run build` | **Passed (0 errors)** | All 38 App Router pages & API routes compiled |

---

## 3. Discovered & Resolved Issues During QA
1. **Tailwind CSS v4 Dark-Mode Media Leakage**: Tailwind v4 defaulted `dark:` to `prefers-color-scheme: dark`, causing low-contrast dark-tinted badges and teal text on light-mode cards. **Resolved** by adding `@custom-variant dark (&:where(.dark, .dark *));` in `app/globals.css` and updating `/verify/[token]` to high-contrast navy/blue.
2. **Turbopack CSS Compilation**: Restored `@tailwindcss/turbopack` loader rules in `next.config.ts` so all Tailwind utility classes compile into the production CSS bundle.
3. **Version-Matched Offer Manifests**: `services/risk-engine.ts` previously compared uploaded PDFs against only the latest offer version (`v2`), causing `v1` (`01-authentic-offer.pdf`) to trigger an `ISSUER_RECORD_MISMATCH` after `v2` was seeded. **Resolved** by matching against the specific `OfferVersion` whose `pdfSha256` matches the uploaded file and improving recruiter email extraction in `services/document-parser.ts`.
4. **Payment-Scam Risk Banding**: Adjusted `PAYMENT_REQUEST_DETECTED` weight to `25` so advance-fee scam offers land in the `SUSPICIOUS` band (`50/100`).
5. **Demo Widget Overlap**: Moved `DemoPanel` to `bottom-4 right-4` so it never overlaps the sidebar `Logout` button on desktop or mobile.
6. **Trust Registry Evidence Gate**: Added explicit server-side check in `POST /api/registry` requiring supporting evidence or an investigation decision before publishing an entry.

---

## 4. Known Security Limitations & Production Requirements
- **Local Database**: Uses SQLite (`dev.db`) as a zero-dependency local fallback when PostgreSQL/Docker is unavailable; production deployments should switch `prisma/schema.prisma` to `postgresql` using `docker-compose.yml`.
- **Malware Scanning**: Local ClamAV scanning is not bundled; files are validated by magic bytes and stored outside `public/` without executing embedded scripts.
- **Email Delivery**: Defaults to in-app notifications when SMTP credentials are not configured.
- **Demo Mode**: `DEMO_MODE` and `NEXT_PUBLIC_DEMO_MODE` must be `"false"` in production (and `/api/demo/switch` returns `404` when `NODE_ENV === "production"`).

---

## 5. OfferTrust 3.0 Upgrade Verification
- **New Automated Tests (`tests/integration/offertrust3.test.ts`)**: **5/5 Passed** (total suite: **16/16 passed** across 3 test files).
- **Build & Routes (`npm run build`)**: **49/49 routes** compiled with 0 TypeScript errors and 0 ESLint errors.
- **New Documentation**: `GOOGLE_AUTH_SETUP.md`, `VAULT_ARCHITECTURE.md`, `STORAGE_SETUP.md`.
