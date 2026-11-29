# OfferTrust 3.0 — Hackathon Readiness & Demo Guide

## Readiness Verdict
OfferTrust 3.0 is **hackathon-ready** for live local demonstration at `http://localhost:3000`. All 16 Vitest unit/integration tests and all 8 Playwright desktop/mobile E2E tests pass with 0 ESLint errors and 0 TypeScript build errors.

## Verified 3-Minute Demo Sequence (Only Passing Features)
1. **0:00–0:40 — Public Verification & Verified Companies (`/`, `/verify/OT-2026-DEMO01`, `/companies`)**:
   - Enter `OT-2026-DEMO01` in Quick Offer Verification -> show Ed25519 manifest validity with candidate PII and salary completely redacted.
2. **0:40–1:30 — Candidate Offer Verification & Scam Check (`/dashboard/candidate/upload`, `/scam-check`)**:
   - Use **Guided Demo Mode** -> **Candidate**, upload `01-authentic-offer.pdf` (`SIGNATURE VERIFIED`, `0/100`), then show `03-tampered-compensation-offer.pdf` (hash & CTC mismatch) and **Scam Check** (`hr@aetherfinteh.example.test` lookalike detection).
3. **1:30–2:20 — Secure Vault, Offer Comparison & Consent (`/vault-files`, `/compare`, `/consent`)**:
   - Upload a document to the AES-256-GCM **Secure Vault**, show **Compare Offers** chart, and demonstrate field-level **Consent Requests** + immediate revocation.
4. **2:20–3:00 — Trust Registry & Admin Audit Chain (`/registry`, `/dashboard/admin`)**:
   - Switch to **Admin** via Guided Demo Mode to show organization approvals, evidence-backed Trust Registry entries, and the `INTACT` SHA-256 hash-chained audit trail.

## Manual Configuration Required for Live Google OAuth
To enable real Google Sign-In (currently **BLOCKED** by missing credentials):
1. Create an OAuth 2.0 Web Client in Google Cloud Console with redirect URI `http://localhost:3000/api/auth/google/callback` (see `GOOGLE_AUTH_SETUP.md`).
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` and restart `npm run start`.
