import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { consentRequestSchema } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { recordAuditEvent } from "@/lib/audit";

export async function GET() {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "CANDIDATE") {
    const requests = await prisma.consentRequest.findMany({
      where: { candidateId: auth.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        organization: {
          select: { name: true, primaryDomain: true, verificationStatus: true },
        },
        requester: {
          select: {
            email: true,
            profile: { select: { fullName: true, designation: true } },
          },
        },
        compensationRecord: {
          select: { id: true, companyName: true, jobTitle: true, isIssuerVerified: true },
        },
        grant: {
          include: {
            fields: true,
            accessLogs: { orderBy: { accessedAt: "desc" } },
          },
        },
      },
    });
    return NextResponse.json({ requests });
  }

  const orgIds = auth.user.memberships
    .filter((m) => m.status === "APPROVED")
    .map((m) => m.organizationId);

  const requests = await prisma.consentRequest.findMany({
    where: {
      organizationId: { in: orgIds },
      ...(auth.user.role === "HR" ? { requesterUserId: auth.user.id } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { name: true } },
      candidate: {
        select: {
          email: true,
          profile: { select: { fullName: true } },
        },
      },
      grant: {
        include: {
          fields: true,
          accessLogs: { orderBy: { accessedAt: "desc" } },
        },
      },
    },
  });

  return NextResponse.json({ requests });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const membership = auth.user.memberships.find(
    (m) =>
      m.status === "APPROVED" &&
      m.canReqConsent &&
      m.organization.verificationStatus === "VERIFIED"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          "Approved HR membership in a verified organization is required to request compensation consent.",
      },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = consentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid consent request." },
      { status: 400 }
    );
  }

  const candidateEmail = parsed.data.candidateEmail.trim().toLowerCase();
  const candidate = await prisma.user.findFirst({
    where: { email: candidateEmail, role: "CANDIDATE" },
    include: {
      compensationRecords: {
        orderBy: [{ isIssuerVerified: "desc" }, { createdAt: "desc" }],
        take: 1,
      },
    },
  });

  // Prevent candidate account enumeration: return 202 generic confirmation even if not found
  if (!candidate) {
    return NextResponse.json(
      {
        ok: true,
        message:
          "If a matching candidate account exists, a consent request has been queued.",
      },
      { status: 202 }
    );
  }

  const created = await prisma.consentRequest.create({
    data: {
      candidateId: candidate.id,
      compensationRecordId: candidate.compensationRecords[0]?.id ?? null,
      requesterUserId: auth.user.id,
      organizationId: membership.organizationId,
      purpose: parsed.data.purpose,
      requestedFieldsJson: JSON.stringify(parsed.data.requestedFields),
      requestedDuration: parsed.data.requestedDuration,
      status: "PENDING",
    },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "HR",
    organizationId: membership.organizationId,
    action: "CONSENT_REQUEST_CREATED",
    resourceType: "ConsentRequest",
    resourceId: created.id,
  });

  await createNotification({
    userId: candidate.id,
    type: "CONSENT_REQUEST",
    title: "New compensation consent request",
    message: `${membership.organization.name} requested access to selected compensation details.`,
    linkUrl: "/dashboard/candidate/consent",
  });

  return NextResponse.json(
    {
      ok: true,
      requestId: created.id,
      message:
        "If a matching candidate account exists, a consent request has been queued.",
    },
    { status: 201 }
  );
}
