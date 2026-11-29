import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateSecureToken, sha256String } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";

function computeShareExpiry(duration: string): {
  expiresAt: Date;
  isOneTime: boolean;
  maxAccesses: number | null;
} {
  const now = Date.now();
  switch (duration) {
    case "ONE_TIME":
      return {
        expiresAt: new Date(now + 7 * 24 * 3600 * 1000),
        isOneTime: true,
        maxAccesses: 1,
      };
    case "1_HOUR":
      return {
        expiresAt: new Date(now + 3600 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
    case "24_HOURS":
      return {
        expiresAt: new Date(now + 24 * 3600 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
    case "30_DAYS":
      return {
        expiresAt: new Date(now + 30 * 24 * 3600 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
    case "7_DAYS":
    default:
      return {
        expiresAt: new Date(now + 7 * 24 * 3600 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
  }
}

export async function GET() {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const shares = await prisma.documentShare.findMany({
    where: {
      OR: [
        { createdById: auth.user.id },
        { recipientEmail: auth.user.email },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      file: {
        select: {
          id: true,
          originalName: true,
          category: true,
          verificationStatus: true,
        },
      },
      accessLogs: { orderBy: { accessedAt: "desc" }, take: 5 },
    },
  });

  return NextResponse.json({ shares });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const fileId = String(body.fileId || "");
  const recipientEmail =
    typeof body.recipientEmail === "string" && body.recipientEmail.trim()
      ? body.recipientEmail.trim().toLowerCase()
      : null;
  const purpose = String(body.purpose || "Document verification").trim();
  const duration = String(body.duration || "7_DAYS");
  const allowDownload = Boolean(body.allowDownload);
  const requireAuth = body.requireAuth !== false;
  const password =
    typeof body.password === "string" && body.password.trim()
      ? body.password.trim()
      : null;

  const file = await prisma.vaultFile.findUnique({ where: { id: fileId } });
  if (!file) {
    return NextResponse.json({ error: "Vault file not found." }, { status: 404 });
  }

  // Ownership / org authorization check
  const isOwner = file.ownerUserId === auth.user.id;
  const isOrgMember =
    file.organizationId &&
    auth.user.memberships.some(
      (m) => m.organizationId === file.organizationId && m.status === "APPROVED"
    );
  if (!isOwner && !isOrgMember) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  // Prevent unrestricted public sharing of sensitive compensation documents
  if (
    (file.category === "Salary Slip" || file.category === "Compensation Documents") &&
    !requireAuth
  ) {
    return NextResponse.json(
      { error: "Sensitive compensation documents require recipient authentication." },
      { status: 400 }
    );
  }

  const rawToken = generateSecureToken(24);
  const tokenHash = sha256String(rawToken);
  const { expiresAt, isOneTime, maxAccesses } = computeShareExpiry(duration);
  const passwordHash = password ? await bcrypt.hash(password, 10) : null;

  const share = await prisma.documentShare.create({
    data: {
      fileId: file.id,
      createdById: auth.user.id,
      recipientEmail,
      purpose,
      permissionType: allowDownload ? "DOWNLOAD" : "VIEW",
      allowDownload,
      requireAuth,
      isOneTime,
      maxAccesses,
      passwordHash,
      tokenHash,
      expiresAt,
    },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    organizationId: file.organizationId,
    action: "VAULT_SHARE_CREATED",
    resourceType: "DocumentShare",
    resourceId: share.id,
    metadata: { duration, isOneTime, allowDownload, requireAuth },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return NextResponse.json(
    {
      share,
      shareUrl: `${appUrl}/share/${rawToken}`,
      rawToken,
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const shareId = String(body.shareId || "");
  const share = await prisma.documentShare.findUnique({ where: { id: shareId } });
  if (!share || share.createdById !== auth.user.id) {
    return NextResponse.json({ error: "Share not found." }, { status: 404 });
  }

  const updated = await prisma.documentShare.update({
    where: { id: share.id },
    data: { revokedAt: new Date() },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "VAULT_SHARE_REVOKED",
    resourceType: "DocumentShare",
    resourceId: share.id,
  });

  return NextResponse.json({ share: updated });
}
