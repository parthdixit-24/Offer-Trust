# OfferTrust Storage Backend Setup

OfferTrust supports two environment-driven private storage backends via `lib/vault-storage.ts`:

## 1. Local Private Filesystem (Default for Development)
```env
STORAGE_BACKEND="local"
VAULT_STORAGE_DIR="./storage/vault"
```
- Files are AES-256-GCM encrypted and stored in `./storage/vault/` outside `public/`.
- Served only through authenticated authorization-checking endpoints (`/api/vault/[id]` and `/api/vault/shares/[token]`).

## 2. S3-Compatible Object Storage / MinIO (Production / Self-Hosted)
```env
STORAGE_BACKEND="s3"
S3_ENDPOINT="http://localhost:9000" # Leave blank for AWS S3
S3_REGION="ap-south-1"
S3_BUCKET="offertrust-vault"
S3_ACCESS_KEY_ID="your-access-key"
S3_SECRET_ACCESS_KEY="your-secret-key"
S3_FORCE_PATH_STYLE="true"
```

## 3. Quotas & Upload Protection
- Defaults: Candidate `1 GB` (`1073741824`), Company `5 GB` (`5368709120`), Max individual file `25 MB` (`26214400`).
- Magic-byte verification blocks executables (`.exe`, `.bat`, `.sh`, `.html`, `.svg`, `MZ`/`ELF` headers).
- Local malware scanning (e.g., ClamAV) is not bundled; integrate a scanner hook before production deployment.
