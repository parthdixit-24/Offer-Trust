# OfferTrust — Requirements Traceability Matrix

| # | Requirement | Persona | UI Page | Backend Endpoint | Core Logic / Model | Automated Test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Candidate Registration & Auth | Candidate | `/register/candidate`, `/login/candidate` | `/api/auth/register/candidate`, `/api/auth/login` | `lib/auth.ts`, `User`, `Session` | `tests/e2e/offertrust.spec.ts` | Implemented |
| 2 | HR Registration & Authorization | HR | `/register/hr`, `/login/hr` | `/api/auth/register/hr`, `/api/organizations` | `OrganizationMembership` | `tests/e2e/offertrust.spec.ts` | Implemented |
| 3 | Company Verification | Company Admin / Admin | `/register/company`, `/dashboard/admin` | `/api/auth/register/company`, `/api/organizations` | `Organization`, `OrgVerificationStatus` | `tests/e2e/offertrust.spec.ts` | Implemented |
| 4 | Offer Letter Upload | Candidate | `/dashboard/candidate/upload` | `POST /api/offers/upload` | `lib/storage.ts`, `OfferDocument` | `tests/e2e/offertrust.spec.ts` | Implemented |
| 5 | Document Text Extraction | Candidate | `/dashboard/candidate/offers/[id]` | `POST /api/offers/upload` | `services/document-parser.ts` (`unpdf`) | `tests/integration/workflows.test.ts` | Implemented |
| 6 | Scanned Document OCR | Candidate | `/dashboard/candidate/upload` | `POST /api/offers/upload` | `services/document-parser.ts` (`tesseract.js`) | `services/document-parser.ts` | Implemented |
| 7 | Offer Authenticity Verification | Candidate / Public | `/verify/[token]`, `/dashboard/candidate/offers/[id]` | `/api/verify/public`, `/api/offers/upload` | `lib/crypto.ts` (Ed25519), `services/risk-engine.ts` | `tests/integration/workflows.test.ts` | Implemented |
| 8 | Fake / Tampered Offer Detection | Candidate | `/dashboard/candidate/offers/[id]` | `POST /api/offers/upload` | `services/risk-engine.ts` | `tests/integration/workflows.test.ts` | Implemented |
| 9 | Exact Duplicate Detection | Candidate | `/dashboard/candidate/offers/[id]` | `POST /api/offers/upload` | `services/duplicate-detector.ts` (SHA-256) | `tests/integration/workflows.test.ts` | Implemented |
| 10 | Probable Duplicate & Conflict Detection | Candidate | `/dashboard/candidate/offers/[id]` | `POST /api/offers/upload` | `services/duplicate-detector.ts` (Jaccard + Ref) | `tests/unit/core.test.ts` | Implemented |
| 11 | Verified Compensation Records | Candidate | `/dashboard/candidate/vault` | `/api/compensation`, `/api/offers/claim` | `lib/crypto.ts` (AES-256-GCM), `CompensationRecord` | `tests/unit/core.test.ts` | Implemented |
| 12 | Candidate-Controlled Consent | Candidate / HR | `/dashboard/candidate/consent`, `/dashboard/hr/consent` | `/api/consent`, `/api/consent/[id]` | `services/consent-enforcer.ts`, `ConsentRequest` | `tests/integration/workflows.test.ts` | Implemented |
| 13 | Field-Level Compensation Sharing | Candidate / HR | `/dashboard/candidate/consent` | `GET / PATCH /api/consent/[id]` | `filterCompensationFields()`, `ConsentField` | `tests/unit/core.test.ts` | Implemented |
| 14 | Consent Expiration | HR | `/dashboard/hr/consent` | `GET /api/consent/[id]` | `computeConsentExpiry()`, `ConsentGrant` | `tests/integration/workflows.test.ts` | Implemented |
| 15 | Consent Revocation | Candidate / HR | `/dashboard/candidate/consent` | `PATCH /api/consent/[id]` | `ConsentGrant.revokedAt` | `tests/integration/workflows.test.ts` | Implemented |
| 16 | Fraud Reporting | Candidate / HR | `/dashboard/candidate/fraud` | `GET / POST /api/fraud` | `FraudReport`, `FraudCase` | `app/api/fraud/route.ts` | Implemented |
| 17 | Evidence Preservation | Candidate / Admin | `/dashboard/candidate/fraud`, `/dashboard/admin` | `POST /api/fraud` | `FraudEvidence` (SHA-256) | `app/api/fraud/route.ts` | Implemented |
| 18 | Administrator Investigation | Platform Admin | `/dashboard/admin` | `PATCH /api/fraud/[id]` | `InvestigationDecision`, `InvestigationNote` | `tests/e2e/offertrust.spec.ts` | Implemented |
| 19 | Evidence-Backed Trust Registry | Public / Admin | `/registry`, `/dashboard/admin` | `GET / POST / PATCH /api/registry` | `RegistryEntry` (evidence/decision gate) | `app/api/registry/route.ts` | Implemented |
| 20 | Appeals & Corrections | User / Admin | `/dashboard/admin` | `GET / POST / PATCH /api/appeals` | `Appeal` | `app/api/appeals/route.ts` | Implemented |
| 21 | Tamper-Evident Audit Trails | Admin / Company | `/dashboard/admin` | `GET /api/audit` | `lib/audit.ts` (`verifyAuditChain`) | `tests/integration/workflows.test.ts` | Implemented |
