import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  putEncryptedVaultObject,
  validateVaultUpload,
} from "@/lib/vault-storage";
import {
  ensureDefaultVaultFolders,
  getOrInitStorageQuota,
  suggestDocumentCategory,
} from "@/services/vault-service";
import { recordAuditEvent } from "@/lib/audit";

function resolveScope(user: {
  id: string;
  role: string;
  memberships: Array<{ organizationId: string; status: string }>;
}) {
  if (user.role === "CANDIDATE") {
    return { ok: true as const, scope: "CANDIDATE" as const, organizationId: null };
  }
  const approved = user.memberships.find((m) => m.status === "APPROVED");
  if (!approved) {
    return {
      ok: false as const,
      error: "Approved organization membership is required to access the workspace vault.",
    };
  }
  return {
    ok: true as const,
    scope: (user.role === "HR" ? "HR" : "COMPANY") as "HR" | "COMPANY",
    organizationId: approved.organizationId,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sc = resolveScope(auth.user);
  if (!sc.ok) {
    return NextResponse.json({ error: sc.error }, { status: 403 });
  }

  const folders = await ensureDefaultVaultFolders({
    scope: sc.scope,
    ownerUserId: sc.scope === "CANDIDATE" ? auth.user.id : undefined,
    organizationId: sc.organizationId ?? undefined,
  });

  const quota = await getOrInitStorageQuota({
    scope: sc.scope === "CANDIDATE" ? "CANDIDATE" : "COMPANY",
    ownerUserId: sc.scope === "CANDIDATE" ? auth.user.id : undefined,
    organizationId: sc.organizationId ?? undefined,
  });

  const folderId = req.nextUrl.searchParams.get("folderId");
  const search = req.nextUrl.searchParams.get("q")?.trim() || "";
  const category = req.nextUrl.searchParams.get("category") || "";
  const showTrash = req.nextUrl.searchParams.get("trash") === "true";

  const files = await prisma.vaultFile.findMany({
    where: {
      scope: sc.scope,
      ...(sc.scope === "CANDIDATE"
        ? { ownerUserId: auth.user.id }
        : { organizationId: sc.organizationId }),
      isTrashed: showTrash,
      ...(folderId && !showTrash ? { folderId } : {}),
      ...(category ? { category } : {}),
      ...(search ? { originalName: { contains: search } } : {}),
    },
    orderBy: [{ isFavourite: "desc" }, { updatedAt: "desc" }],
    include: {
      folder: { select: { id: true, name: true } },
      versions: { orderBy: { versionNumber: "desc" } },
      accessLogs: { orderBy: { accessedAt: "desc" }, take: 5 },
    },
  });

  return NextResponse.json({ folders, files, quota, scope: sc.scope });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sc = resolveScope(auth.user);
  if (!sc.ok) {
    return NextResponse.json({ error: sc.error }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await req.json();
    if (body.action === "CREATE_FOLDER") {
      const name = String(body.name || "").trim().slice(0, 60);
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Folder name must be at least 2 characters." },
          { status: 400 }
        );
      }
      const folder = await prisma.vaultFolder.create({
        data: {
          name,
          scope: sc.scope,
          ownerUserId: sc.scope === "CANDIDATE" ? auth.user.id : null,
          organizationId: sc.organizationId,
          isDefault: false,
        },
      });
      return NextResponse.json({ folder }, { status: 201 });
    }
    return NextResponse.json({ error: "Unsupported JSON action." }, { status: 400 });
  }

  const rl = checkRateLimit(`vault-upload:${auth.user.id}`, 25, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Vault upload rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { detectedMime, sha256Hash } = validateVaultUpload(
      buffer,
      file.name,
      file.type
    );

    const quota = await getOrInitStorageQuota({
      scope: sc.scope === "CANDIDATE" ? "CANDIDATE" : "COMPANY",
      ownerUserId: sc.scope === "CANDIDATE" ? auth.user.id : undefined,
      organizationId: sc.organizationId ?? undefined,
    });

    if (quota.usedBytes + buffer.length > quota.maxBytes) {
      return NextResponse.json(
        { error: "Storage quota exceeded. Delete unused files to free space." },
        { status: 413 }
      );
    }

    const folders = await ensureDefaultVaultFolders({
      scope: sc.scope,
      ownerUserId: sc.scope === "CANDIDATE" ? auth.user.id : undefined,
      organizationId: sc.organizationId ?? undefined,
    });

    const requestedFolderId = fd.get("folderId");
    const targetFolder =
      (typeof requestedFolderId === "string" &&
        folders.find((f) => f.id === requestedFolderId)) ||
      folders.find((f) => f.name !== "Trash") ||
      folders[0];

    const category = suggestDocumentCategory(file.name);
    const stored = await putEncryptedVaultObject(buffer, file.name);

    const created = await prisma.$transaction(async (tx) => {
      const vf = await tx.vaultFile.create({
        data: {
          folderId: targetFolder.id,
          ownerUserId: auth.user.id,
          organizationId: sc.organizationId,
          scope: sc.scope,
          originalName: file.name,
          storedKey: stored.storedKey,
          storageBackend: stored.storageBackend,
          mimeType: detectedMime,
          fileSize: buffer.length,
          sha256Hash,
          isEncrypted: true,
          encryptionKeyId: stored.keyId,
          encryptionIv: stored.ivBase64,
          encryptionTag: stored.tagBase64,
          category,
          versions: {
            create: {
              versionNumber: 1,
              storedKey: stored.storedKey,
              fileSize: buffer.length,
              sha256Hash,
              encryptionIv: stored.ivBase64,
              encryptionTag: stored.tagBase64,
              uploadedById: auth.user.id,
            },
          },
          accessLogs: {
            create: {
              actorUserId: auth.user.id,
              action: "UPLOAD",
            },
          },
        },
        include: {
          folder: { select: { id: true, name: true } },
          versions: true,
        },
      });

      await tx.storageQuota.update({
        where: { id: quota.id },
        data: { usedBytes: { increment: buffer.length } },
      });

      return vf;
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId: sc.organizationId,
      action: "VAULT_FILE_UPLOADED",
      resourceType: "VaultFile",
      resourceId: created.id,
      metadata: { scope: sc.scope, fileSize: buffer.length, category },
    });

    return NextResponse.json({ file: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Vault upload failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
