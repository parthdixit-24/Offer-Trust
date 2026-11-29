import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireRole, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  decryptJson,
  encryptJson,
  generateSecureToken,
  sha256String,
} from "@/lib/crypto";
import {
  buildOtpAuthUri,
  generateBase32Secret,
  verifyTotpCode,
} from "@/lib/totp";
import { recordAuditEvent } from "@/lib/audit";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [oauthAccounts, sessions, recentEvents] = await Promise.all([
    prisma.oAuthAccount.findMany({
      where: { userId: auth.user.id },
      select: { id: true, provider: true, email: true, linkedAt: true },
    }),
    prisma.session.findMany({
      where: {
        userId: auth.user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
    }),
    prisma.auditLog.findMany({
      where: { actorId: auth.user.id },
      orderBy: { sequenceNumber: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        resourceType: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    email: auth.user.email,
    role: auth.user.role,
    twoFactorEnabled: auth.user.twoFactorEnabled,
    currentSessionId: auth.session.id,
    oauthAccounts,
    sessions,
    recentEvents,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const action = String(body.action || "");

  if (action === "CHANGE_PASSWORD") {
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }
    const valid = await verifyPassword(currentPassword, auth.user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 403 }
      );
    }
    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: auth.user.id },
      data: { passwordHash },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "PASSWORD_CHANGED",
      resourceType: "User",
      resourceId: auth.user.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "REVOKE_SESSION") {
    const sessionId = String(body.sessionId || "");
    await prisma.session.updateMany({
      where: { id: sessionId, userId: auth.user.id },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "REVOKE_ALL_SESSIONS") {
    await prisma.session.updateMany({
      where: { userId: auth.user.id, id: { not: auth.session.id } },
      data: { revokedAt: new Date() },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "ALL_OTHER_SESSIONS_REVOKED",
      resourceType: "User",
      resourceId: auth.user.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "SETUP_2FA") {
    const secret = generateBase32Secret();
    const recoveryCodes = Array.from({ length: 6 }, () =>
      generateSecureToken(4).toUpperCase()
    );
    const encryptedSecret = encryptJson({ secret });
    const recoveryCodeHashesJson = JSON.stringify(
      recoveryCodes.map((c) => sha256String(c))
    );

    await prisma.twoFactorCredential.upsert({
      where: { userId: auth.user.id },
      create: {
        userId: auth.user.id,
        encryptedSecret,
        recoveryCodeHashesJson,
      },
      update: {
        encryptedSecret,
        recoveryCodeHashesJson,
      },
    });

    const uri = buildOtpAuthUri(auth.user.email, secret);
    const qrDataUrl = await QRCode.toDataURL(uri, { width: 180 });
    return NextResponse.json({ secret, qrDataUrl, recoveryCodes });
  }

  if (action === "ENABLE_2FA") {
    const code = String(body.code || "");
    const cred = await prisma.twoFactorCredential.findUnique({
      where: { userId: auth.user.id },
    });
    if (!cred) {
      return NextResponse.json({ error: "Initialize 2FA setup first." }, { status: 400 });
    }
    const { secret } = decryptJson<{ secret: string }>(cred.encryptedSecret);
    if (!verifyTotpCode(secret, code)) {
      return NextResponse.json({ error: "Invalid 6-digit TOTP code." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: auth.user.id },
      data: { twoFactorEnabled: true },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "TWO_FACTOR_ENABLED",
      resourceType: "User",
      resourceId: auth.user.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "DISABLE_2FA") {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: auth.user.id },
        data: { twoFactorEnabled: false },
      }),
      prisma.twoFactorCredential.deleteMany({ where: { userId: auth.user.id } }),
    ]);
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "TWO_FACTOR_DISABLED",
      resourceType: "User",
      resourceId: auth.user.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "EXPORT_DATA") {
    const [offers, vaultFiles, timeline] = await Promise.all([
      prisma.offerDocument.findMany({
        where: { uploadedByUserId: auth.user.id },
        select: {
          id: true,
          originalFilename: true,
          claimedCompanyName: true,
          claimedJobTitle: true,
          createdAt: true,
        },
      }),
      prisma.vaultFile.findMany({
        where: { ownerUserId: auth.user.id },
        select: { id: true, originalName: true, category: true, fileSize: true, createdAt: true },
      }),
      prisma.recruitmentTimelineEvent.findMany({
        where: { userId: auth.user.id },
      }),
    ]);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      account: {
        email: auth.user.email,
        role: auth.user.role,
        fullName: auth.user.profile?.fullName,
      },
      offerDocuments: offers,
      vaultFiles,
      timelineEvents: timeline,
    });
  }

  return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
}
