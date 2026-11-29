# OfferTrust — Testing Strategy & Execution

## Test Suites
- **Unit Tests** (`tests/unit/core.test.ts`, `tests/unit/assistant.test.ts`): Pure-logic verification of compensation math, AES-256-GCM encryption, Ed25519 signatures, magic-byte file validation, text normalization, Jaccard similarity, deterministic risk rules, consent field filtering, and Smart Assistant recommendations.
- **Integration Tests** (`tests/integration/workflows.test.ts`, `tests/integration/offertrust3.test.ts`): Real Prisma SQLite database + file storage + parsing of all 6 synthetic PDFs (`01`–`06`), concurrent `Promise.all` one-time consent race, expired/revoked/cross-org consent, encrypted vault round-trip, executable rejection, TOTP 2FA, Scam Check, and SHA-256 audit chain integrity.
- **End-to-End Browser Tests** (`tests/e2e/offertrust.spec.ts`): Playwright Chromium tests across Desktop (`1366×768`) and Mobile (`390×844`) viewports covering public routes, Role-Selection Modal, Quick Verify, unauthenticated `401` guards, Google OAuth unconfigured notice, Candidate offer upload, Secure Vault persistence, Scam Check, and HR/Company/Admin dashboards.

## Commands
```bash
npm run typecheck    # TypeScript strict check
npm run lint         # ESLint
npm test             # Vitest unit & integration suites
npm run test:e2e     # Playwright desktop & mobile E2E suite (requires running server on :3000)
npm run validate:repo # Repo size (< 7 MB), branch count, secret scan, and docs check
```

## Blocked / External Configuration
- Live Google OAuth sign-in is **BLOCKED** in local evaluation without `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; PKCE/state generation and unconfigured error handling are verified by automated tests.
