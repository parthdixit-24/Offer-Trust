import { NextRequest, NextResponse } from "next/server";
import { getSessionContext, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateRegistryCode } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";
import { RegistryEntityType, RegistryStatus } from "@prisma/client";
import { canPublishFraudCase } from "@/lib/registry-policy";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const includeAll = req.nextUrl.searchParams.get("scope") === "admin";

  if (includeAll) {
    const auth = await requireRole(["PLATFORM_ADMIN"]);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const entries = await prisma.registryEntry.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        fraudCase: { include: { fraudReport: { select: { caseNumber: true } } } },
        appeals: true,
      },
    });
    return NextResponse.json({ entries });
  }

  // Public Trust Registry: strictly non-sensitive public entries only
  const entries = await prisma.registryEntry.findMany({
    where: {
      isPublic: true,
      ...(q
        ? {
            OR: [
              { identifierValue: { contains: q } },
              { scamType: { contains: q } },
              { entryCode: { contains: q } },
              { publicSummary: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { decidedAt: "desc" },
    select: {
      id: true,
      entryCode: true,
      entityType: true,
      identifierValue: true,
      scamType: true,
      severity: true,
      status: true,
      publicSummary: true,
      decidedAt: true,
      expiresAt: true,
      organization: { select: { name: true } },
    },
  });

  const ctx = await getSessionContext();
  return NextResponse.json({
    entries,
    authenticated: Boolean(ctx),
    notice:
      "Absence from the OfferTrust Registry does not guarantee an organization is legitimate. Only evidence-backed, administrator-reviewed cases are published.",
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const fraudCaseId = String(body.fraudCaseId || "");
  const entityType = body.entityType as RegistryEntityType;
  const identifierValue = String(body.identifierValue || "").trim();
  const scamType = String(body.scamType || "").trim();
  const severity = String(body.severity || "HIGH").trim();
  const publicSummary = String(body.publicSummary || "").trim();
  const justification = String(body.justification || "").trim();
  const isPublic = Boolean(body.isPublic);

  if (!fraudCaseId || !identifierValue || !scamType || justification.length < 10) {
    return NextResponse.json(
      {
        error:
          "Registry entries require an associated fraud case, identifier, scam type, and documented justification (min 10 chars).",
      },
      { status: 400 }
    );
  }

  const fraudCase = await prisma.fraudCase.findUnique({
    where: { id: fraudCaseId },
    include: {
      decisions: true,
      fraudReport: { include: { evidence: true } },
    },
  });
  if (!fraudCase) {
    return NextResponse.json(
      { error: "Associated fraud case not found." },
      { status: 404 }
    );
  }
  if (
    fraudCase.fraudReport.evidence.length === 0 &&
    fraudCase.decisions.length === 0
  ) {
    return NextResponse.json(
      {
        error:
          "Trust Registry entries require supporting evidence or an authorized investigation decision.",
      },
      { status: 400 }
    );
  }
  if (isPublic && !canPublishFraudCase(fraudCase)) {
    return NextResponse.json(
      { error: "Public registry entries require a confirmed fraud investigation decision." },
      { status: 400 }
    );
  }

  const entry = await prisma.registryEntry.create({
    data: {
      entryCode: generateRegistryCode(),
      fraudCaseId,
      organizationId: fraudCase.fraudReport.organizationId,
      entityType,
      identifierValue,
      scamType,
      severity,
      status: isPublic ? "CONFIRMED_FRAUD" : "UNDER_INVESTIGATION",
      publicSummary:
        publicSummary || "Verified fraud indicator based on reviewed case evidence.",
      justification,
      decidedById: auth.user.id,
      isPublic,
    },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "PLATFORM_ADMIN",
    action: "REGISTRY_ENTRY_CREATED",
    resourceType: "RegistryEntry",
    resourceId: entry.id,
    metadata: { entryCode: entry.entryCode, isPublic, entityType },
  });

  return NextResponse.json({ entry }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const entryId = String(body.entryId || "");
  const status = body.status as RegistryStatus;
  const reason = String(body.reason || "").trim();

  if (!entryId || !status || reason.length < 5) {
    return NextResponse.json(
      { error: "Entry ID, status, and documented reason are required." },
      { status: 400 }
    );
  }

  if (status === "CONFIRMED_FRAUD" || status === "RESTRICTED") {
    const entry = await prisma.registryEntry.findUnique({
      where: { id: entryId },
      include: { fraudCase: { include: { decisions: true } } },
    });
    if (!entry) {
      return NextResponse.json({ error: "Registry entry not found." }, { status: 404 });
    }
    if (!canPublishFraudCase(entry.fraudCase)) {
      return NextResponse.json(
        { error: "Public registry entries require a confirmed fraud investigation decision." },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.registryEntry.update({
    where: { id: entryId },
    data: {
      status,
      isPublic: status === "CONFIRMED_FRAUD" || status === "RESTRICTED",
      justification: reason,
    },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "PLATFORM_ADMIN",
    action: "REGISTRY_ENTRY_UPDATED",
    resourceType: "RegistryEntry",
    resourceId: updated.id,
    metadata: { status, reason },
  });

  return NextResponse.json({ entry: updated });
}
