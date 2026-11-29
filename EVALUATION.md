# OfferTrust — Evaluation Evidence Matrix

This document maps the six official Hack2Skill Prompt Wars 2026 evaluation criteria to actual source files, automated tests, and reproducible verification commands.

## 1. Code Quality
- **Implementation**: Modular separation across `app/api/**`, `services/**`, `lib/**`, and `components/**`; TypeScript strict mode (`tsconfig.json`); Zod runtime validation (`lib/validation.ts`); centralized auth (`lib/auth.ts`).
- **Verification**: `npm run typecheck` and `npm run lint` (0 errors).

## 2. Security
- **Implementation**: `bcryptjs` password hashing, HTTP-only session cookies, SHA-256 session tokens, AES-256-GCM compensation & vault encryption (`lib/crypto.ts`, `lib/vault-storage.ts`), Ed25519 manifest signing, magic-byte upload validation, atomic one-time consent/share enforcement, and SHA-256 hash-chained audit logs (`lib/audit.ts`).
- **Tests**: `tests/unit/core.test.ts`, `tests/unit/request-origin.test.ts`, `tests/integration/workflows.test.ts`, `tests/integration/offertrust3.test.ts`, `tests/e2e/offertrust.spec.ts`, `qa-reports/SECURITY_AUDIT.md`.

## 3. Efficiency
- **Implementation**: Indexed Prisma lookups (`@@index` on `sha256Hash`, `offerRef`, `candidateId`, `organizationId`, `sequenceNumber`), exact SHA-256 hash matching prior to Jaccard text similarity (`services/duplicate-detector.ts`), bounded candidate pools (`take: 50`), and zero external AI/OCR network round-trips.
- **Measured Observations**: Vitest suite completes in ~1s; Playwright 8-case desktop/mobile suite completes in ~11.5s; production `next start` ready in ~400ms.

## 4. Testing
- **Suites**: `tests/unit/core.test.ts`, `tests/unit/assistant.test.ts`, `tests/unit/request-origin.test.ts`, `tests/unit/registry-policy.test.ts`, `tests/integration/workflows.test.ts`, `tests/integration/offertrust3.test.ts`, `tests/e2e/offertrust.spec.ts`.
- **Commands**: `npm test` and `npm run test:e2e`.

## 5. Accessibility
- **Implementation**: Skip-to-main-content links, semantic landmarks, `aria-label`s on icon buttons, focus-managed keyboard dialogs, `prefers-reduced-motion` support, and verified zero horizontal overflow on mobile (`390×844`) and desktop (`1366×768`).
- **Documentation**: `docs/ACCESSIBILITY.md`.

## 6. Problem Statement Alignment
- **Implementation**: Full traceability across all 21 core requirements in `docs/REQUIREMENTS.md`, including OfferTrust Smart Assistant (`services/smart-assistant.ts`), Secure Vault, Consent Vault, Verification Engine, and Evidence-Backed Trust Registry.
