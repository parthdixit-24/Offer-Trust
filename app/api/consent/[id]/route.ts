import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  accessAuthorizedCompensation,
  computeConsentExpiry,
} from "@/services/consent-enforcer";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const membership = auth.user.memberships.find((m) => m.status === "APPROVED");
  if (!membership) {
    return NextResponse.json(
      { error: "No approved organization membership." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

  const result = await accessAuthorizedCompensation({
    consentRequestId: id,
    accessorUserId: auth.user.id,
    accessorOrganizationId: membership.organizationId,
    ipAddress: ip,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  return NextResponse.json(result.data, {
    headers: { "Cache-Control": "no-store, private" },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = await req.json();
  const action = body.action as "APPROVE" | "REJECT" | "REVOKE";

  const cr = await prisma.consentRequest.findUnique({
    where: { id },
    include: { grant: true, organization: true },
  });

  if (!cr || cr.candidateId !== auth.user.id) {
    return NextResponse.json(
      { error: "Consent request not found." },
      { status: 404 }
    );
  }

  if (action === "REJECT") {
    const updated = await prisma.consentRequest.update({
      where: { id: cr.id },
      data: { status: "REJECTED" },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "CANDIDATE",
      organizationId: cr.organizationId,
      action: "CONSENT_REJECTED",
      resourceType: "ConsentRequest",
      resourceId: cr.id,
    });
    await createNotification({
      userId: cr.requesterUserId,
      type: "CONSENT_REJECTED",
      title: "Consent request declined",
      message: "A candidate declined your compensation consent request.",
      linkUrl: "/dashboard/hr/consent",
    });
    return NextResponse.json({ request: updated });
  }

  if (action === "REVOKE") {
    if (!cr.grant) {
      return NextResponse.json(
        { error: "No active consent grant to revoke." },
        { status: 400 }
      );
    }
    await prisma.$transaction([
      prisma.consentGrant.update({
        where: { id: cr.grant.id },
        data: {
          revokedAt: new Date(),
          revocationReason:
            typeof body.reason === "string"
              ? body.reason.trim()
              : "Revoked by candidate",
        },
      }),
      prisma.consentRequest.update({
        where: { id: cr.id },
        data: { status: "REVOKED" },
      }),
    ]);

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "CANDIDATE",
      organizationId: cr.organizationId,
      action: "CONSENT_REVOKED",
      resourceType: "ConsentRequest",
      resourceId: cr.id,
    });
    await createNotification({
      userId: cr.requesterUserId,
      type: "CONSENT_REVOKED",
      title: "Compensation consent revoked",
      message: "A candidate revoked previously granted compensation access.",
      linkUrl: "/dashboard/hr/consent",
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "APPROVE") {
    const requestedFields = JSON.parse(cr.requestedFieldsJson) as string[];
    const approvedFields: string[] = Array.isArray(body.approvedFields)
      ? body.approvedFields.filter((f: string) => requestedFields.includes(f))
      : requestedFields;

    if (approvedFields.length === 0) {
      return NextResponse.json(
        { error: "Select at least one field to approve, or reject the request." },
        { status: 400 }
      );
    }

    const { expiresAt, isOneTime, maxAccesses } = computeConsentExpiry(
      cr.requestedDuration
    );
    const isPartial = approvedFields.length < requestedFields.length;

    await prisma.$transaction(async (tx) => {
      await tx.consentRequest.update({
        where: { id: cr.id },
        data: { status: isPartial ? "PARTIALLY_APPROVED" : "APPROVED" },
      });

      const grant = await tx.consentGrant.upsert({
        where: { consentRequestId: cr.id },
        create: {
          consentRequestId: cr.id,
          isOneTime,
          maxAccesses,
          expiresAt,
        },
        update: {
          isOneTime,
          maxAccesses,
          expiresAt,
          revokedAt: null,
        },
      });

      await tx.consentField.deleteMany({ where: { consentGrantId: grant.id } });
      await tx.consentField.createMany({
        data: requestedFields.map((f) => ({
          consentGrantId: grant.id,
          fieldName: f,
          approved: approvedFields.includes(f),
        })),
      });
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "CANDIDATE",
      organizationId: cr.organizationId,
      action: "CONSENT_APPROVED",
      resourceType: "ConsentRequest",
      resourceId: cr.id,
      metadata: { approvedFields, duration: cr.requestedDuration },
    });

    await createNotification({
      userId: cr.requesterUserId,
      type: "CONSENT_APPROVED",
      title: "Compensation consent approved",
      message: `${cr.organization.name} was granted ${isPartial ? "partial" : "full"} access to requested compensation fields.`,
      linkUrl: "/dashboard/hr/consent",
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
