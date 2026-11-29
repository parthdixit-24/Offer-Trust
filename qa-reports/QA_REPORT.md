# OfferTrust 3.0 — Master QA Report

## Follow-up verification — 2026-11-29

- **TypeScript and ESLint:** passed, with zero lint warnings.
- **Vitest:** 23/23 tests passed across six files.
- **Playwright:** 8/8 desktop and mobile browser tests passed against a production build. These now run in CI.
- **Security:** cross-origin API writes are rejected by the Next.js proxy; a browser test confirms HTTP 403 after sign-in.
- **Accessibility:** the role dialog now moves focus inside, wraps Tab navigation, and restores focus on close; browser tests verify the keyboard sequence.
- **Vault:** the company quota uses 64-bit database fields so the configured 5 GB limit works. The integration and browser suites verify it.
- **Problem alignment:** public Trust Registry entries now require a confirmed fraud case and investigation decision. The admin action stays disabled until confirmation.
- **Local database:** the quota schema was synchronized after backing up the SQLite database; both existing quota rows retained their values. The backup is in the system temporary directory.

The scores shown by an external evaluator are not reproducible from this repository alone. The earlier results below are retained as historical evidence.

**Session Date**: 2026-11-29  
**Target Environment**: `http://localhost:3000` (Next.js 16.4.6 Production Build)  
**Test Frameworks**: Vitest (`npm test`) + Playwright (`npm run test:e2e`)

## Executive Test Summary
- **Vitest Unit & Integration Tests (`npm test`)**: **16 / 16 PASSED** (100% pass rate across `core.test.ts`, `workflows.test.ts`, `offertrust3.test.ts`).
- **Playwright E2E Browser Tests (`npm run test:e2e`)**: **8 / 8 PASSED** (4 desktop `1366x768` + 4 mobile `390x844`, 0 console errors, 0 page errors, 0 horizontal overflow).
- **ESLint (`npm run lint`)**: **0 errors** (2 minor `no-location-assign-relative-destination` warnings).
- **Production Build (`npm run build`)**: **PASSED (49/49 routes compiled, 0 TypeScript errors)**.
- **Real Google OAuth Sign-In**: **BLOCKED** (local `.env` does not contain live `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`; OAuth state/PKCE/configuration-notice flow tested and **PASSED**).

## Key Test Case Matrix
| Test ID | Feature | Role | Route / Endpoint | Expected | Actual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| QA-01 | Landing & Quick Verify | Public | `/`, `/api/verify/public` | Non-PII verification of `OT-2026-DEMO01` | Verified `Aether FinTech Pvt Ltd`, PII redacted | **PASS** |
| QA-02 | Role Selection Modal | Public | `/` | Opens on Login/Get Started, closes on Esc | Opened & closed cleanly | **PASS** |
| QA-03 | Unauth API Guard | Public | `/api/vault`, `/api/audit`, `/api/compensation` | Rejects with HTTP `401` | Returned `401` on all 5 checked endpoints | **PASS** |
| QA-04 | Google OAuth Unconfigured | Public | `/api/auth/google/start` | Redirects with configuration notice | Redirected with `?oauth_error=google_not_configured` | **PASS** (Live OAuth **BLOCKED**) |
| QA-05 | Candidate Offer Upload | Candidate | `/dashboard/candidate/upload` | `01-authentic-offer.pdf` -> `SIGNATURE VERIFIED` | Matched manifest & Ed25519 signature | **PASS** |
| QA-06 | Candidate Vault Persistence | Candidate | `/dashboard/candidate/vault-files` | Encrypted upload persists across reload | Persisted after `page.reload()` | **PASS** |
| QA-07 | Scam Check Lookalike | Candidate | `/dashboard/candidate/scam-check` | Flags `hr@aetherfinteh.example.test` | Flagged `LOOKALIKE DOMAIN` | **PASS** |
| QA-08 | HR, Company, Admin Portals | HR/Co/Admin | `/dashboard/hr`, `/company`, `/admin` | Role-scoped dashboards & intact audit chain | All rendered, Admin showed `INTACT` | **PASS** |
| QA-09 | Vault Folder Move IDOR | Candidate | `PATCH /api/vault/[id]` | Reject cross-user `folderId` | Fixed & enforces `403` | **FIXED** |
| QA-10 | Org Membership IDOR | Company Admin | `PATCH /api/organizations` | Reject cross-org `membershipId` | Fixed & enforces `404` | **FIXED** |
| QA-11 | TOTP 2FA Login Enforcement | All | `POST /api/auth/login` | Require 6-digit TOTP when `twoFactorEnabled` | Wired & enforced server-side | **FIXED** |

Artifacts: HTML report at `qa-reports/test-results/html/index.html`, screenshots in `qa-reports/screenshots/`.
