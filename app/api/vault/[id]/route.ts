import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  deleteVaultObject,
  getDecryptedVaultObject,
} from "@/lib/vault-storage";
import { recordAuditEvent } from "@/lib/audit";

async function authorizeFile(
  fileId: string,
  user: {
    id: string;
    role: string;
    memberships: Array<{ organizationId: string; status: string }>;
  }
) {
  const file = await prisma.vaultFile.findUnique({ where: { id: fileId } });
  if (!file) return { ok: false as const, status: 404, error: "File not found." };

  if (file.scope === "CANDIDATE") {
    if (file.ownerUserId !== user.id) {
      return { ok: false as const, status: 403, error: "Access denied." };
    }
    return { ok: true as const, file };
  }

  const orgIds = user.memberships
    .filter((m) => m.status === "APPROVED")
    .map((m) => m.organizationId);
  if (!file.organizationId || !orgIds.includes(file.organizationId)) {
    return { ok: false as const, status: 403, error: "Organization access denied." };
  }
  return { ok: true as const, file };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const check = await authorizeFile(id, auth.user);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const mode = req.nextUrl.searchParams.get("mode") === "preview" ? "inline" : "attachment";
  const buf = await getDecryptedVaultObject({
    storedKey: check.file.storedKey,
    storageBackend: check.file.storageBackend,
    ivBase64: check.file.encryptionIv,
    tagBase64: check.file.encryptionTag,
  });

  await prisma.documentAccessLog.create({
    data: {
      fileId: check.file.id,
      actorUserId: auth.user.id,
      action: mode === "inline" ? "PREVIEW" : "DOWNLOAD",
    },
  });

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": check.file.mimeType,
      "Content-Disposition": `${mode}; filename="${check.file.originalName}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const check = await authorizeFile(id, auth.user);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (typeof body.originalName === "string" && body.originalName.trim()) {
    data.originalName = body.originalName.trim().slice(0, 140);
  }
  if (typeof body.folderId === "string") {
    const targetFolder = await prisma.vaultFolder.findUnique({
      where: { id: body.folderId },
    });
    const ownsFolder =
      targetFolder &&
      targetFolder.scope === check.file.scope &&
      (check.file.scope === "CANDIDATE"
        ? targetFolder.ownerUserId === auth.user.id
        : targetFolder.organizationId === check.file.organizationId);
    if (!ownsFolder) {
      return NextResponse.json(
        { error: "Invalid target folder." },
        { status: 403 }
      );
    }
    data.folderId = body.folderId;
  }
  if (typeof body.isFavourite === "boolean") {
    data.isFavourite = body.isFavourite;
  }
  if (typeof body.category === "string") {
    data.category = body.category;
  }
  if (Array.isArray(body.tags)) {
    data.tagsJson = JSON.stringify(body.tags.slice(0, 10));
  }
  if (body.action === "TRASH") {
    if (check.file.retentionHold) {
      return NextResponse.json(
        { error: "This document is under an investigation retention hold and cannot be deleted." },
        { status: 403 }
      );
    }
    data.isTrashed = true;
    data.trashedAt = new Date();
  }
  if (body.action === "RESTORE") {
    data.isTrashed = false;
    data.trashedAt = null;
  }

  const updated = await prisma.vaultFile.update({
    where: { id: check.file.id },
    data,
    include: { folder: { select: { id: true, name: true } } },
  });

  await prisma.documentAccessLog.create({
    data: {
      fileId: check.file.id,
      actorUserId: auth.user.id,
      action: body.action || "UPDATE",
    },
  });

  return NextResponse.json({ file: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const check = await authorizeFile(id, auth.user);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  if (check.file.retentionHold) {
    return NextResponse.json(
      { error: "Cannot permanently delete a document under investigation retention hold." },
      { status: 403 }
    );
  }

  await deleteVaultObject(check.file.storedKey, check.file.storageBackend);
  await prisma.vaultFile.delete({ where: { id: check.file.id } });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    organizationId: check.file.organizationId,
    action: "VAULT_FILE_DELETED",
    resourceType: "VaultFile",
    resourceId: check.file.id,
  });

  return NextResponse.json({ ok: true });
}
