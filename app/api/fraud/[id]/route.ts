import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FraudCaseStatus } from "@prisma/client";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["PLATFORM_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = await req.json();

  const fraudCase = await prisma.fraudCase.findUnique({
    where: { id },
    include: { fraudReport: true },
  });
  if (!fraudCase) {
    return NextResponse.json({ error: "Fraud case not found." }, { status: 404 });
  }

  const status = body.status as FraudCaseStatus | undefined;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const justification =
    typeof body.justification === "string" ? body.justification.trim() : "";

  if (status && justification.length < 5) {
    return NextResponse.json(
      { error: "Investigation status decisions require a documented reason." },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    if (status) {
      await tx.fraudCase.update({
        where: { id: fraudCase.id },
        data: { status, assignedAdminId: auth.user.id },
      });
      await tx.investigationDecision.create({
        data: {
          fraudCaseId: fraudCase.id,
          decidedById: auth.user.id,
          outcome: status,
          justification,
        },
      });
    }
    if (note) {
      await tx.investigationNote.create({
        data: {
          fraudCaseId: fraudCase.id,
          authorId: auth.user.id,
          note,
        },
      });
    }
  });

  if (status) {
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "PLATFORM_ADMIN",
      action: "FRAUD_CASE_UPDATED",
      resourceType: "FraudCase",
      resourceId: fraudCase.id,
      metadata: {
        caseNumber: fraudCase.fraudReport.caseNumber,
        status,
        justification,
      },
    });
    await createNotification({
      userId: fraudCase.fraudReport.reporterUserId,
      type: "FRAUD_STATUS_CHANGED",
      title: `Fraud case ${fraudCase.fraudReport.caseNumber} updated`,
      message: `Case status changed to ${status.replace(/_/g, " ")}.`,
      linkUrl: "/dashboard/candidate/fraud",
    });
  }

  return NextResponse.json({ ok: true });
}
