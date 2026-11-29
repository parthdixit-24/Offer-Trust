# OfferTrust 3.0 — Observed Performance Report

Measured during automated test execution on `http://localhost:3000` (local Windows 11, Next.js 16.4.6 production build):

- **Production Server Startup**: `372 ms` (`next start`).
- **Vitest Unit & Integration Suite (16 tests)**: `1.02 s` total execution (`core.test.ts` 16 ms, `offertrust3.test.ts` 52 ms, `workflows.test.ts` 294 ms).
- **Playwright E2E Suite (8 tests across Desktop 1366×768 & Mobile 390×844)**: `11.5 s` total:
  - Public routes + Role Modal + Quick Verify: `2.1 s` (desktop), `2.2 s` (mobile)
  - Unauthenticated API & OAuth guard checks: `797 ms` (desktop), `919 ms` (mobile)
  - Candidate full workflow (login, 11 routes, PDF upload/verify, vault upload/reload, scam check): `4.8 s` (desktop), `5.2 s` (mobile)
  - HR + Company + Admin login & dashboard render: `2.2 s` (desktop), `2.3 s` (mobile)
- **Horizontal Overflow**: `0` pixels overflow on both `1366×768` and `390×844`.
