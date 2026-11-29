# OfferTrust System Architecture

## 1. High-Level Architecture
OfferTrust uses a modular Next.js App Router architecture separating:
- **Presentation Layer (`app/`, `components/`)**: Role-scoped dashboards (`/dashboard/candidate`, `/dashboard/hr`, `/dashboard/company`, `/dashboard/admin`), public verification (`/verify/[token]`), and public Trust Registry (`/registry`).
- **API Layer (`app/api/**`)**: Server-enforced authentication, role checks, Zod input validation, and rate limiting.
- **Domain Services (`services/`)**:
  - `document-parser.ts`: PDF text extraction (`unpdf`), local OCR (`tesseract.js`), text normalization, and regex field extraction.
  - `duplicate-detector.ts`: 4-level duplicate & conflict detection (SHA-256 exact match, token Jaccard similarity, structured reference matching, conflicting record detection).
  - `risk-engine.ts`: Deterministic weighted rule engine (0–100 heuristic score) decoupled from `VerificationStatus`.
  - `offer-generator.ts`: INR compensation calculator, canonical payload builder, Ed25519 signing, QR code generation, and `pdf-lib` PDF rendering.
  - `consent-enforcer.ts`: Transactional one-time/time-bound consent validation and field-level filtering.
- **Security & Persistence (`lib/`)**:
  - `auth.ts`: HTTP-only session cookies, SHA-256 hashed session tokens, account lockout.
  - `crypto.ts`: AES-256-GCM encryption, Ed25519 signing/verification, SHA-256 hashing.
  - `audit.ts`: Append-only SHA-256 hash-chained `AuditLog` writer and chain verifier.

## 2. Database Schema Overview
Normalized relational models in `prisma/schema.prisma`:
- **Identity**: `User`, `UserProfile`, `UserPreference`, `Session`, `EmailVerificationToken`, `PasswordResetToken`
- **Organizations**: `Organization`, `OrganizationDomain`, `OrganizationMembership`, `OrganizationInvitation`, `OrganizationVerificationRequest`
- **Offers & Verification**: `Offer`, `OfferVersion`, `OfferDocument`, `DocumentAnalysis`, `VerificationResult`, `VerificationRuleResult`, `DuplicateMatch`, `DigitalSignatureRecord`, `VerificationRequest`
- **Consent & Vault**: `CompensationRecord` (AES-256-GCM encrypted payload), `ConsentRequest`, `ConsentGrant`, `ConsentField`, `ConsentAccessLog`
- **Fraud & Governance**: `FraudReport`, `FraudCase`, `FraudEvidence`, `InvestigationNote`, `InvestigationDecision`, `RegistryEntry`, `Appeal`, `Notification`, `AuditLog`, `SecurityEvent`

## 3. Verification Pipeline
1. Receive multipart upload -> validate magic bytes (PDF/PNG/JPEG) & 10 MB limit -> store outside `public/` -> compute SHA-256.
2. Extract text (`unpdf` or `tesseract.js` OCR) -> normalize text -> extract structured fields without fabricating missing data.
3. Match against authoritative `Offer` & `Organization` records.
4. Run 4-level duplicate & conflict detection without leaking third-party PII.
5. Evaluate deterministic risk rules -> save `VerificationResult` & `VerificationRuleResult` -> record `AuditLog` & `Notification`.

## 4. Digital Signature & Audit Integrity
- **Offer Manifest**: Canonical JSON containing offer reference, version, organization, candidate email, dates, and INR compensation is signed with Ed25519 (`SIGNING_KEY_ID`).
- **Audit Hash Chain**: Each `AuditLog` entry hashes `(sequenceNumber, actorId, actorRole, organizationId, action, resourceType, resourceId, metadataJson, previousHash, createdAtIso)` with SHA-256. Note: hash chaining provides tamper evidence against record modification, not absolute immutability if an attacker controls both the database and key infrastructure.
