# OfferTrust 3.0 — Interactive Button & Navigation Audit

| Element | Page / Component | Expected Action | Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| `Login` / `Get Started` | `PublicNavbar` | Opens Role-Selection Modal; `Escape` closes | Opens modal with role cards; `Escape` closes cleanly | **PASS** |
| `Verify Authenticity` | `/` (`QuickVerifyWidget`) | Queries `/api/verify/public` and renders non-PII card | Renders `Aether FinTech Pvt Ltd` + `PII & Salary Redacted` | **PASS** |
| `Upload & Check Offer Letter` | `/` | Redirects unauth to `/login/candidate`; auth to `/dashboard/candidate/upload` | Redirected unauth to `/login/candidate` | **PASS** |
| `Continue with Google` | Login / Register pages | Starts OAuth or shows config notice when unset | Shows `google_not_configured` notice | **PASS** (Live OAuth **BLOCKED**) |
| `Sign In` | `RoleLoginForm` | Authenticates & redirects to role dashboard | Redirected Candidate, HR, Company, Admin | **PASS** |
| `Submit & Analyze Offer` | `/dashboard/candidate/upload` | Uploads PDF, runs pipeline, navigates to results | Navigated to `/offers/[id]`, showed `SIGNATURE VERIFIED` | **PASS** |
| `Upload Files` / `New Folder` | `SecureVaultWorkspace` | Encrypts & persists file across reload | Persisted `01-authentic-offer.pdf` across `page.reload()` | **PASS** |
| `Analyze Recruitment Signal` | `/dashboard/candidate/scam-check` | Runs domain/payment scan | Displayed `LOOKALIKE DOMAIN` warning | **PASS** |
| `Logout` | `DashboardShell` | Revokes session & redirects to `/` | Revokes session cookie & redirects to `/` | **PASS** |
