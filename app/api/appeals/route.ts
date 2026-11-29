import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const where =
    auth.user.role === "PLATFORM_ADMIN" ? {} : { submittedById: auth.user.id };

  const appeals = await prisma.appeal.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      registryEntry: {
        select: {
          entryCode: true,
          identifierValue: true,
          scamType: true,
          status: true,
        },
      },
      submittedBy: {
        select: { email: true, profile: { select: { fullName: true } } },
      },
    },
  });

  return NextResponse.json({ appeals });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const registryEntryId = String(body.registryEntryId || "");
  const entryCode = String(body.entryCode || "").trim();
  const reason = String(body.reason || "").trim();
  const evidenceNote = String(body.evidenceNote || "").trim();

  if ((!registryEntryId && !entryCode) || reason.length < 10) {
    return NextResponse.json(
      { error: "Registry entry ID/code and a detailed appeal reason (min 10 chars) are required." },
      { status: 400 }
    );
  }

  const entry = await prisma.registryEntry.findFirst({
    where: registryEntryId ? { id: registryEntryId } : { entryCode },
  });
  if (!entry) {
    return NextResponse.json(
      { error: "Trust Registry entry not found." },
      { status: 404 }
    );
  }

  const appeal = await prisma.$transaction(async (tx) => {
    const created = await tx.appeal.create({
      data: {
        registryEntryId: entry.id,
        submittedById: auth.user.id,
        reason,
        evidenceNote: evidenceNote || null,
      },
    });
    await tx.registryEntry.update({
      where: { id: entry.id },
      data: { status: "UNDER_APPEAL" },
    });
    return created;
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "REGISTRY_APPEAL_SUBMITTED",
    resourceType: "Appeal",
    resourceId: appeal.id,
    metadata: { entryCode: entry.entryCode },
  });

  return NextResponse.json({ appeal }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["PLATFORM_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const appealId = String(body.appealId || "");
  const decision = body.decision === "APPROVED" ? "APPROVED" : "REJECTED";
  const reviewDecision = String(body.reviewDecision || "").trim();

  if (!appealId || reviewDecision.length < 5) {
    return NextResponse.json(
      { error: "Appeal ID and documented review decision are required." },
      { status: 400 }
    );
  }

  const appeal = await prisma.appeal.findUnique({ where: { id: appealId } });
  if (!appeal) {
    return NextResponse.json({ error: "Appeal not found." }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.appeal.update({
      where: { id: appeal.id },
      data: {
        status: decision,
        reviewedById: auth.user.id,
        reviewDecision,
        reviewedAt: new Date(),
      },
    });
    await tx.registryEntry.update({
      where: { id: appeal.registryEntryId },
      data: {
        status: decision === "APPROVED" ? "CLEARED" : "CONFIRMED_FRAUD",
        isPublic: decision !== "APPROVED",
      },
    });
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "PLATFORM_ADMIN",
    action: "REGISTRY_APPEAL_REVIEWED",
    resourceType: "Appeal",
    resourceId: appeal.id,
    metadata: { decision, reviewDecision },
  });

  await createNotification({
    userId: appeal.submittedById,
    type: "APPEAL_DECIDED",
    title: `Registry appeal ${decision.toLowerCase()}`,
    message: `Your appeal has been ${decision.toLowerCase()} by platform administration.`,
    linkUrl: "/registry",
  });

  return NextResponse.json({ ok: true });
}
