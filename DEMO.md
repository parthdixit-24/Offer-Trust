# OfferTrust Hackathon Demo Guide

## 1. Synthetic Demo Credentials
*(Only active when `DEMO_MODE=true`)*
- **Candidate**: `candidate@example.test` / `Demo@OfferTrust2026!`
- **HR Professional**: `hr@example.test` / `Demo@OfferTrust2026!`
- **Company Admin**: `company@example.test` / `Demo@OfferTrust2026!`
- **Platform Admin**: `admin@example.test` / `Admin@OfferTrust2026!`

## 2. Sample Synthetic PDFs (`public/demo-offers/`)
1. `01-authentic-offer.pdf` — Digitally signed Offer `OT-2026-DEMO01`. Uploading as Candidate matches the SHA-256 PDF manifest & Ed25519 signature (`SIGNATURE_VERIFIED`, Risk 0/100).
2. `02-exact-duplicate-offer.pdf` — Exact byte-for-byte duplicate. Uploading triggers `EXISTING_UPLOAD` without accusing the candidate of fraud.
3. `03-tampered-compensation-offer.pdf` — Claims `OT-2026-DEMO01` with altered CTC (`INR 28,50,000`). Triggers `CRYPTO_SIGNATURE_MISMATCH` (+40) and `ISSUER_RECORD_MISMATCH` (+35) -> `SUSPICIOUS` (75/100).
4. `04-suspicious-payment-scam-offer.pdf` — Contains security deposit UPI demand + shortened `bit.ly` link + free webmail recruiter -> `SUSPICIOUS`.
5. `05-unregistered-employer-offer.pdf` — Unregistered employer -> `UNVERIFIED` (not falsely labeled as fraud).

## 3. Recommended 3-Minute Demo Sequence
1. **Landing & Public QR Verify (30s)**: Enter `OT-2026-DEMO01` on `/` to show instant cryptographic verification with zero PII/salary leakage.
2. **Candidate Upload & Tampered Detection (45s)**: Log into Candidate Portal, upload `01-authentic-offer.pdf` (Verified), then `03-tampered-compensation-offer.pdf` (Tampered hash & CTC mismatch explained).
3. **Consent-Based Compensation Vault (45s)**: Open Candidate Consent Requests, approve only `annualCtc` (leaving `fixedSalary` unchecked), log into HR Portal to view only `annualCtc`, then revoke consent as Candidate and show HR is immediately blocked.
4. **Trust Registry & Audit Chain (30s)**: Show `/registry` (`OTR-2026-DEMO01`) and Platform Admin Audit Trail showing intact SHA-256 hash chain.
