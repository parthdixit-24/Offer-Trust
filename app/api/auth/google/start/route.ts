import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionContext } from "@/lib/auth";
import { encryptJson, generateSecureToken } from "@/lib/crypto";
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  isGoogleOAuthConfigured,
} from "@/lib/google-oauth";

const OAUTH_COOKIE_NAME = "ot_google_oauth";

export async function GET(req: NextRequest) {
  const role = req.nextUrl.searchParams.get("role") || "CANDIDATE";
  const mode = req.nextUrl.searchParams.get("mode") || "login";
  const fallbackLogin =
    role === "HR"
      ? "/login/hr"
      : role === "COMPANY_ADMIN"
      ? "/login/company"
      : role === "PLATFORM_ADMIN"
      ? "/login/admin"
      : "/login/candidate";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL(`${fallbackLogin}?oauth_error=google_not_configured`, req.url)
    );
  }

  if (
    role === "PLATFORM_ADMIN" &&
    process.env.ENABLE_ADMIN_GOOGLE_AUTH !== "true"
  ) {
    return NextResponse.redirect(
      new URL("/login/admin?oauth_error=admin_google_disabled", req.url)
    );
  }

  let linkUserId: string | null = null;
  if (mode === "link") {
    const ctx = await getSessionContext();
    if (!ctx) {
      return NextResponse.redirect(
        new URL("/login/candidate?oauth_error=session_required", req.url)
      );
    }
    linkUserId = ctx.user.id;
  }

  const state = generateSecureToken(24);
  const nonce = generateSecureToken(24);
  const { codeVerifier, codeChallenge } = generatePkcePair();

  const encryptedState = encryptJson({
    state,
    nonce,
    codeVerifier,
    role,
    mode,
    linkUserId,
    fallbackLogin,
  });

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_COOKIE_NAME, encryptedState, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const authUrl = buildGoogleAuthUrl({ state, nonce, codeChallenge });
  return NextResponse.redirect(authUrl);
}
