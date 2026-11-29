# Google Authentication Setup Guide (OfferTrust 3.0)

OfferTrust integrates Google OpenID Connect (Authorization Code Flow with PKCE S256, `state`, `nonce`, and server-side JWKS `id_token` verification via `jose`) directly into OfferTrust's existing `User`, `OAuthAccount`, and `Session` architecture.

## 1. Google Cloud Project & Auth Platform
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create or select a project (e.g. `OfferTrust-2026`).
2. Navigate to **Google Auth Platform** (or **APIs & Services -> OAuth consent screen**):
   - **App name**: `OfferTrust`
   - **User support email**: your developer email
   - **Audience**: `External` (add test users while in Testing mode)
   - **Scopes**: request ONLY minimal identity scopes:
     - `openid`
     - `email`
     - `profile`

## 2. Create OAuth 2.0 Client ID
1. Go to **Clients -> Create Client -> Web application**.
2. **Authorized JavaScript origins**:
   - Local: `http://localhost:3000`
   - Production: `https://your-domain.com`
3. **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Production: `https://your-domain.com/api/auth/google/callback`

## 3. Environment Configuration
Add the generated credentials to `.env` (never commit `.env` to source control):
```env
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3000/api/auth/google/callback"
ENABLE_ADMIN_GOOGLE_AUTH="false"
```

## 4. Security & Role Rules
- Google Sign-In establishes **identity** (`sub`), not **authorization**.
- Existing email/password accounts are **never silently merged**; users must sign in with their password and link Google in the **Security Center**.
- HR and Company Admin accounts remain restricted until organization verification and membership approvals are completed.
- Platform Admin Google registration is disabled; Google login for admins is disabled by default (`ENABLE_ADMIN_GOOGLE_AUTH="false"`).
