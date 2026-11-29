import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sha256String } from "@/lib/crypto";
import { getDecryptedVaultObject } from "@/lib/vault-storage";
import { checkRateLimit } from "@/lib/rate-limit";

async function handleShareAccess(
  req: NextRequest,
  token: string,
  suppliedPassword?: string
) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rl = checkRateLimit(`share:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many share access attempts." },
      { status: 429 }
    );
  }

  const tokenHash = sha256String(token);
  const share = await prisma.documentShare.findUnique({
    where: { tokenHash },
    include: { file: true },
  });

  if (!share) {
    return NextResponse.json({ error: "Share link not found." }, { status: 404 });
  }
  if (share.revokedAt) {
    return NextResponse.json(
      { error: "This share link has been revoked." },
      { status: 403 }
    );
  }
  if (share.expiresAt <= new Date()) {
    return NextResponse.json(
      { error: "This share link has expired." },
      { status: 403 }
    );
  }

  const ctx = await getSessionContext();
  if (share.requireAuth && !ctx) {
    return NextResponse.json(
      { error: "Authentication required to access this shared document." },
      { status: 401 }
    );
  }
  if (
    share.recipientEmail &&
    ctx?.user.email.toLowerCase() !== share.recipientEmail.toLowerCase()
  ) {
    return NextResponse.json(
      { error: "This share link is restricted to a different recipient email." },
      { status: 403 }
    );
  }

  if (share.passwordHash) {
    if (!suppliedPassword) {
      return NextResponse.json(
        { error: "Password required.", passwordRequired: true },
        { status: 401 }
      );
    }
    const ok = await bcrypt.compare(suppliedPassword, share.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Incorrect share password." },
        { status: 403 }
      );
    }
  }

  // Atomic one-time / max-access enforcement
  const updated = await prisma.documentShare.updateMany({
    where: {
      id: share.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      ...(share.maxAccesses !== null
        ? { accessCount: { lt: share.maxAccesses } }
        : {}),
    },
    data: { accessCount: { increment: 1 } },
  });

  if (updated.count === 0) {
    return NextResponse.json(
      { error: "One-time share limit already consumed or link invalidated." },
      { status: 403 }
    );
  }

  await prisma.documentAccessLog.create({
    data: {
      fileId: share.fileId,
      shareId: share.id,
      actorUserId: ctx?.user.id ?? null,
      action: "SHARE_ACCESS",
      ipAddress: ip,
    },
  });

  const downloadMode =
    req.nextUrl.searchParams.get("download") === "true" && share.allowDownload;
  const buf = await getDecryptedVaultObject({
    storedKey: share.file.storedKey,
    storageBackend: share.file.storageBackend,
    ivBase64: share.file.encryptionIv,
    tagBase64: share.file.encryptionTag,
  });

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": share.file.mimeType,
      "Content-Disposition": `${downloadMode ? "attachment" : "inline"}; filename="${share.file.originalName}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  return handleShareAccess(req, token);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const body = await req.json().catch(() => ({}));
  return handleShareAccess(req, token, body.password);
}
