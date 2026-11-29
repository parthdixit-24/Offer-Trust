import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { recordAuditEvent } from "@/lib/audit";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "CANDIDATE") {
    const requests = await prisma.verificationRequest.findMany({
      where: { requesterUserId: auth.user.id },
      orderBy: { createdAt: "desc" },
      include: { organization: { select: { name: true } } },
    });
    return NextResponse.json({ requests });
  }

  if (auth.user.role === "HR" || auth.user.role === "COMPANY_ADMIN") {
    const orgIds = auth.user.memberships
      .filter((m) => m.status === "APPROVED")
      .map((m) => m.organizationId);
    const requests = await prisma.verificationRequest.findMany({
      where: { organizationId: { in: orgIds } },
      orderBy: { createdAt: "desc" },
      include: {
        requester: { select: { email: true, profile: { select: { fullName: true } } } },
      },
    });
    return NextResponse.json({ requests });
  }

  const requests = await prisma.verificationRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ requests });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const documentId = typeof body.documentId === "string" ? body.documentId : null;
  const claimedCompany =
    typeof body.claimedCompany === "string" ? body.claimedCompany.trim() : "";

  if (!claimedCompany) {
    return NextResponse.json(
      { error: "Company name is required." },
      { status: 400 }
    );
  }

  const org = await prisma.organization.findFirst({
    where: { name: { contains: claimedCompany } },
  });

  const created = await prisma.verificationRequest.create({
    data: {
      documentId,
      organizationId: org?.id ?? null,
      requesterUserId: auth.user.id,
      claimedCompany,
      requestNote:
        typeof body.note === "string" ? body.note.trim().slice(0, 500) : null,
    },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "CANDIDATE",
    organizationId: org?.id ?? null,
    action: "ISSUER_VERIFICATION_REQUESTED",
    resourceType: "VerificationRequest",
    resourceId: created.id,
  });

  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const requestId = typeof body.requestId === "string" ? body.requestId : "";
  const decision = body.decision === "CONFIRMED" ? "CONFIRMED" : "REJECTED";
  const responseNote =
    typeof body.responseNote === "string" ? body.responseNote.trim() : "";

  const vr = await prisma.verificationRequest.findUnique({
    where: { id: requestId },
  });
  if (!vr || !vr.organizationId) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const allowed = auth.user.memberships.some(
    (m) => m.organizationId === vr.organizationId && m.status === "APPROVED"
  );
  if (!allowed) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const updated = await prisma.verificationRequest.update({
    where: { id: vr.id },
    data: {
      status: decision,
      responderUserId: auth.user.id,
      responseNote,
      respondedAt: new Date(),
    },
  });

  if (vr.documentId) {
    await prisma.verificationResult.updateMany({
      where: { documentId: vr.documentId },
      data: {
        verificationStatus:
          decision === "CONFIRMED" ? "VERIFIED_BY_ISSUER" : "SUSPICIOUS",
        issuerAuthStatus:
          decision === "CONFIRMED" ? "CONFIRMED_BY_HR" : "DISPUTED_BY_HR",
      },
    });
  }

  await createNotification({
    userId: vr.requesterUserId,
    type: "OFFER_VERIFIED",
    title: `Issuer verification ${decision.toLowerCase()}`,
    message: `${vr.claimedCompany} responded to your verification request (${decision}).`,
    linkUrl: vr.documentId
      ? `/dashboard/candidate/offers/${vr.documentId}`
      : "/dashboard/candidate",
  });

  return NextResponse.json({ request: updated });
}
