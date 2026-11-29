import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { isIndependentAppealReviewer, reviewRegistryAppeal } from "@/services/registry-appeals";
import { z } from "zod";

const submitAppeal = z.object({
  registryEntryId: z.string().trim().min(1).max(100).optional(),
  entryCode: z.string().trim().min(1).max(100).optional(),
  reason: z.string().trim().min(10).max(2000),
  evidenceNote: z.string().trim().max(2000).optional(),
}).refine((input) => Boolean(input.registryEntryId || input.entryCode));

const reviewAppeal = z.object({
  appealId: z.string().trim().min(1).max(100),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewDecision: z.string().trim().min(5).max(2000),
});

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
          decidedById: true,
          fraudCase: { select: { decisions: { select: { decidedById: true, outcome: true } } } },
        },
      },
      submittedBy: {
        select: { email: true, profile: { select: { fullName: true } } },
      },
    },
  });

  return NextResponse.json({
    appeals: appeals.map(({ registryEntry, ...appeal }) => ({
      ...appeal,
      registryEntry: {
        entryCode: registryEntry.entryCode,
        identifierValue: registryEntry.identifierValue,
        scamType: registryEntry.scamType,
        status: registryEntry.status,
      },
      canReview: auth.user.role === "PLATFORM_ADMIN" && ["SUBMITTED", "UNDER_REVIEW"].includes(appeal.status) &&
        isIndependentAppealReviewer(auth.user.id, registryEntry),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const input = submitAppeal.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: "Registry entry ID/code and a detailed appeal reason (min 10 chars) are required." },
      { status: 400 }
    );
  }
  const { registryEntryId, entryCode, reason, evidenceNote } = input.data;

  const entry = await prisma.registryEntry.findFirst({
    where: {
      ...(registryEntryId ? { id: registryEntryId } : { entryCode }),
      isPublic: true,
      status: { in: ["CONFIRMED_FRAUD", "RESTRICTED", "UNDER_APPEAL"] },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  if (!entry) {
    return NextResponse.json(
      { error: "Trust Registry entry not found." },
      { status: 404 }
    );
  }

  const appeal = await prisma.appeal.create({
    data: {
      registryEntryId: entry.id,
      submittedById: auth.user.id,
      reason,
      evidenceNote: evidenceNote || null,
    },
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

  const input = reviewAppeal.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: "Appeal ID and documented review decision are required." },
      { status: 400 }
    );
  }
  const { appealId, decision, reviewDecision } = input.data;
  const result = await reviewRegistryAppeal(appealId, auth.user.id, decision, reviewDecision);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "PLATFORM_ADMIN",
    action: "REGISTRY_APPEAL_REVIEWED",
    resourceType: "Appeal",
    resourceId: appealId,
    metadata: { decision, reviewDecision },
  });

  await createNotification({
    userId: result.submittedById,
    type: "APPEAL_DECIDED",
    title: `Registry appeal ${decision.toLowerCase()}`,
    message: `Your appeal has been ${decision.toLowerCase()} by platform administration.`,
    linkUrl: "/registry",
  });

  return NextResponse.json({ ok: true });
}
