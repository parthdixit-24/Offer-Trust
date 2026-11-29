# OfferTrust 3.0 — Bug Report & Resolution Log

| Bug ID | Severity | Component / Route | Root Cause | Fix Applied | Retest Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | **High** | `PATCH /api/vault/[id]` | `folderId` update did not verify that the target folder belonged to the current user/organization. | Added ownership & scope verification on `targetFolder` returning `403` on mismatch. | **FIXED** |
| **BUG-02** | **High** | `PATCH /api/organizations` | `UPDATE_MEMBERSHIP` updated `where: { id: membershipId }` without scoping to `organizationId`. | Scoped lookup with `findFirst({ where: { id: membershipId, organizationId } })` returning `404` on mismatch. | **FIXED** |
| **BUG-03** | **Medium** | `POST /api/auth/login` & `RoleLoginForm` | TOTP 2FA could be enabled in Security Center, but login route did not prompt for/verify `totpCode`. | Added `requires2FA` challenge in `/api/auth/login` and conditional TOTP input in `RoleLoginForm.tsx`. | **FIXED** |
| **BUG-04** | **Low** | `POST /api/vault/shares` | Redundant boolean precedence in compensation document auth check. | Cleaned up explicit check for `Salary Slip` and `Compensation Documents`. | **FIXED** |
| **BUG-05** | **Medium** | Port 3000 stale server | Previous `next start` daemon held port 3000 after rebuild, causing `__next_error__` on chunk mismatch. | Stopped stale PID and started freshly built production server. | **FIXED** |
