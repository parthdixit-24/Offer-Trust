# OfferTrust Secure Vault Architecture

## 1. Encryption & Key Management
- **Algorithm**: AES-256-GCM authenticated encryption (`lib/vault-storage.ts`).
- **Nonces**: Unique 12-byte cryptographically random IV generated per file and per version, stored alongside the 16-byte authentication tag in `VaultFile` / `VaultFileVersion`.
- **Key Management**: `ENCRYPTION_KEY` (64-char hex) and `VAULT_KEY_ID` are loaded from environment variables outside source control and separated from encrypted binary storage.

## 2. Role Scopes & Isolation
- **Candidate Vault (`CANDIDATE`)**: 12 default folders (`Offer Letters`, `Compensation Documents`, `Salary Slips`, `Resume and CV`, `Employment Records`, `Experience Certificates`, `Internship Certificates`, `Educational Certificates`, `Professional Certifications`, `Shared Documents`, `Other Documents`, `Trash`). Default quota: 1 GB.
- **HR Vault (`HR`)**: 8 organization-scoped folders; strictly isolated to approved `OrganizationMembership`.
- **Company Vault (`COMPANY`)**: 10 organization-scoped folders; default quota: 5 GB shared organization storage.

## 3. Document Sharing & Atomic Enforcement
- Shares store SHA-256 hashes of 24-byte random tokens (`DocumentShare.tokenHash`), recipient email bindings, optional bcrypt password hashes, expiration timestamps, and `ONE_TIME` atomic `updateMany` counters.
- Every preview, download, and share access is logged to `DocumentAccessLog`.
- Documents under an investigation `retentionHold` cannot be trashed or permanently deleted.
