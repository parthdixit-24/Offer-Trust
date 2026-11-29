import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { UserRole } from "@prisma/client";
import { prisma } from "./db";
import { generateSecureToken, sha256String } from "./crypto";

export const SESSION_COOKIE_NAME = "offertrust_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256String(rawToken);
  const csrfToken = generateSecureToken(24);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const hdrs = await headers();
  const ipAddress =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip") ||
    "127.0.0.1";
  const userAgent = hdrs.get("user-agent")?.slice(0, 250) || "unknown";

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      csrfToken,
      ipAddress,
      userAgent,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { session, csrfToken };
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionContext() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256String(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          profile: true,
          preferences: true,
          memberships: {
            include: {
              organization: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }
  if (session.user.status === "SUSPENDED" || session.user.status === "DEACTIVATED") {
    return null;
  }

  return {
    session: {
      id: session.id,
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
    },
    user: session.user,
  };
}

export async function requireRole(allowedRoles?: UserRole[]) {
  const ctx = await getSessionContext();
  if (!ctx) {
    return { ok: false as const, status: 401, error: "Authentication required." };
  }
  if (allowedRoles && !allowedRoles.includes(ctx.user.role)) {
    return {
      ok: false as const,
      status: 403,
      error: "You do not have permission to perform this action.",
    };
  }
  return { ok: true as const, ...ctx };
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "CANDIDATE":
      return "/dashboard/candidate";
    case "HR":
      return "/dashboard/hr";
    case "COMPANY_ADMIN":
      return "/dashboard/company";
    case "PLATFORM_ADMIN":
      return "/dashboard/admin";
  }
}
