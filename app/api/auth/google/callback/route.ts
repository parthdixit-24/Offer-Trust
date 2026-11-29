import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  createSession,
  getDashboardPathForRole,
  getSessionContext,
} from "@/lib/auth";
import { decryptJson, generateSecureToken } from "@/lib/crypto";
import {
  exchangeAndVerifyGoogleCode,
  isGoogleOAuthConfigured,
} from "@/lib/google-oauth";
import { recordAuditEvent } from "@/lib/audit";
import bcrypt from "bcryptjs";

const OAUTH_COOKIE_NAME = "ot_google_oauth";

interface OAuthStatePayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  role: string;
  mode: string;
  linkUserId: string | null;
  fallbackLogin: string;
}

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const rawStateCookie = cookieStore.get(OAUTH_COOKIE_NAME)?.value;
  cookieStore.delete(OAUTH_COOKIE_NAME);

  let saved: OAuthStatePayload | null = null;
  try {
    if (rawStateCookie) {
      saved = decryptJson<OAuthStatePayload>(rawStateCookie);
    }
  } catch {
    saved = null;
  }

  const fallback = saved?.fallbackLogin || "/login/candidate";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL(`${fallback}?oauth_error=google_not_configured`, req.url)
    );
  }

  const errorParam = req.nextUrl.searchParams.get("error");
  if (errorParam) {
    return NextResponse.redirect(
      new URL(`${fallback}?oauth_error=cancelled`, req.url)
    );
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");

  if (!saved || !code || !state || state !== saved.state) {
    return NextResponse.redirect(
      new URL(`${fallback}?oauth_error=invalid_state`, req.url)
    );
  }

  try {
    const identity = await exchangeAndVerifyGoogleCode({
      code,
      codeVerifier: saved.codeVerifier,
      expectedNonce: saved.nonce,
    });

    if (!identity.emailVerified) {
      return NextResponse.redirect(
        new URL(`${fallback}?oauth_error=email_unverified`, req.url)
      );
    }

    // Flow A: Explicit account linking from Security Center
    if (saved.mode === "link" && saved.linkUserId) {
      const ctx = await getSessionContext();
      if (!ctx || ctx.user.id !== saved.linkUserId) {
        return NextResponse.redirect(
          new URL(`${fallback}?oauth_error=session_mismatch`, req.url)
        );
      }

      const existingSub = await prisma.oAuthAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: "google",
            providerAccountId: identity.sub,
          },
        },
      });
      if (existingSub && existingSub.userId !== ctx.user.id) {
        return NextResponse.redirect(
          new URL("/dashboard/candidate/security?oauth_error=already_linked_elsewhere", req.url)
        );
      }

      await prisma.oAuthAccount.upsert({
        where: {
          provider_providerAccountId: {
            provider: "google",
            providerAccountId: identity.sub,
          },
        },
        create: {
          userId: ctx.user.id,
          provider: "google",
          providerAccountId: identity.sub,
          email: identity.email,
        },
        update: { email: identity.email },
      });

      await recordAuditEvent({
        actorId: ctx.user.id,
        actorRole: ctx.user.role,
        action: "GOOGLE_ACCOUNT_LINKED",
        resourceType: "User",
        resourceId: ctx.user.id,
      });

      const securityPath =
        ctx.user.role === "HR"
          ? "/dashboard/hr/security"
          : ctx.user.role === "COMPANY_ADMIN"
          ? "/dashboard/company/security"
          : "/dashboard/candidate/security";
      return NextResponse.redirect(new URL(`${securityPath}?linked=google`, req.url));
    }

    // Flow B: Existing linked Google account (identified by stable `sub`)
    const linked = await prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "google",
          providerAccountId: identity.sub,
        },
      },
      include: { user: true },
    });

    if (linked) {
      if (
        linked.user.role === "PLATFORM_ADMIN" &&
        process.env.ENABLE_ADMIN_GOOGLE_AUTH !== "true"
      ) {
        return NextResponse.redirect(
          new URL("/login/admin?oauth_error=admin_google_disabled", req.url)
        );
      }
      if (
        linked.user.status === "SUSPENDED" ||
        linked.user.status === "DEACTIVATED"
      ) {
        return NextResponse.redirect(
          new URL(`${fallback}?oauth_error=account_suspended`, req.url)
        );
      }

      await createSession(linked.user.id);
      await recordAuditEvent({
        actorId: linked.user.id,
        actorRole: linked.user.role,
        action: "USER_GOOGLE_LOGIN",
        resourceType: "User",
        resourceId: linked.user.id,
      });

      return NextResponse.redirect(
        new URL(getDashboardPathForRole(linked.user.role), req.url)
      );
    }

    // Flow C: Prevent silent account takeover on matching email
    const existingEmailUser = await prisma.user.findUnique({
      where: { email: identity.email },
    });
    if (existingEmailUser) {
      return NextResponse.redirect(
        new URL(`${fallback}?oauth_error=account_exists_link_required`, req.url)
      );
    }

    // Flow D: New user onboarding (strictly role-gated!)
    if (saved.role === "PLATFORM_ADMIN") {
      return NextResponse.redirect(
        new URL("/login/admin?oauth_error=admin_registration_disabled", req.url)
      );
    }
    if (saved.role === "COMPANY_ADMIN") {
      return NextResponse.redirect(
        new URL("/register/company?oauth_notice=company_requires_org_onboarding", req.url)
      );
    }

    const assignedRole = saved.role === "HR" ? "HR" : "CANDIDATE";
    const randomPwHash = await bcrypt.hash(generateSecureToken(32), 10);

    const newUser = await prisma.user.create({
      data: {
        email: identity.email,
        passwordHash: randomPwHash,
        role: assignedRole,
        status: "ACTIVE",
        emailVerified: true,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            fullName: identity.name,
            avatarUrl: identity.picture ?? null,
            professionalStatus:
              assignedRole === "HR" ? "Pending Organization Approval" : "Job Seeker",
            acceptedTermsAt: new Date(),
          },
        },
        preferences: { create: {} },
        oauthAccounts: {
          create: {
            provider: "google",
            providerAccountId: identity.sub,
            email: identity.email,
          },
        },
      },
    });

    await createSession(newUser.id);
    await recordAuditEvent({
      actorId: newUser.id,
      actorRole: newUser.role,
      action: "USER_GOOGLE_REGISTERED",
      resourceType: "User",
      resourceId: newUser.id,
    });

    return NextResponse.redirect(
      new URL(getDashboardPathForRole(newUser.role), req.url)
    );
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(
      new URL(`${fallback}?oauth_error=verification_failed`, req.url)
    );
  }
}
