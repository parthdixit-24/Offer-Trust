import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, getDashboardPathForRole, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordAuditEvent } from "@/lib/audit";
import { decryptJson } from "@/lib/crypto";
import { verifyTotpCode } from "@/lib/totp";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    const rl = checkRateLimit(`login:${ip}`, 20, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login input." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Account temporarily locked due to repeated failed attempts." },
        { status: 423 }
      );
    }

    if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
      return NextResponse.json(
        { error: "This account is suspended or deactivated. Contact support." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil:
            nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (parsed.data.expectedRole && user.role !== parsed.data.expectedRole) {
      return NextResponse.json(
        {
          error: `Please use the ${user.role.replace("_", " ")} login portal for this account.`,
        },
        { status: 403 }
      );
    }

    if (user.twoFactorEnabled) {
      const totpCode = typeof body.totpCode === "string" ? body.totpCode.trim() : "";
      if (!totpCode) {
        return NextResponse.json(
          { requires2FA: true, error: "Two-factor authentication code required." },
          { status: 401 }
        );
      }
      const cred = await prisma.twoFactorCredential.findUnique({
        where: { userId: user.id },
      });
      if (!cred) {
        return NextResponse.json(
          { error: "2FA credential configuration missing." },
          { status: 500 }
        );
      }
      const { secret } = decryptJson<{ secret: string }>(cred.encryptedSecret);
      if (!verifyTotpCode(secret, totpCode)) {
        return NextResponse.json(
          { requires2FA: true, error: "Invalid two-factor authentication code." },
          { status: 401 }
        );
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const { csrfToken } = await createSession(user.id);

    await recordAuditEvent({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN_SUCCESS",
      resourceType: "User",
      resourceId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        fullName: user.profile?.fullName ?? user.email,
      },
      csrfToken,
      redirectTo: getDashboardPathForRole(user.role),
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Authentication service error." },
      { status: 500 }
    );
  }
}
