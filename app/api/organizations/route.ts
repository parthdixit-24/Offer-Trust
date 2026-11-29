import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateSecureToken, sha256String } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { OrgVerificationStatus, MembershipStatus } from "@prisma/client";

export async function GET() {
  const auth = await requireRole(["COMPANY_ADMIN", "PLATFORM_ADMIN", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "PLATFORM_ADMIN") {
    const organizations = await prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        domains: true,
        memberships: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                role: true,
                profile: { select: { fullName: true, designation: true } },
              },
            },
          },
        },
        verificationRequests: { orderBy: { createdAt: "desc" } },
      },
    });
    return NextResponse.json({ organizations });
  }

  const orgIds = auth.user.memberships.map((m) => m.organizationId);
  const organizations = await prisma.organization.findMany({
    where: { id: { in: orgIds } },
    include: {
      domains: true,
      memberships: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              profile: { select: { fullName: true, designation: true } },
            },
          },
        },
      },
      invitations: { orderBy: { createdAt: "desc" }, take: 20 },
      verificationRequests: { orderBy: { createdAt: "desc" } },
    },
  });

  return NextResponse.json({ organizations });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["COMPANY_ADMIN", "PLATFORM_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const action = String(body.action || "");

  // Admin: verify/reject organization
  if (action === "REVIEW_ORG") {
    if (auth.user.role !== "PLATFORM_ADMIN") {
      return NextResponse.json({ error: "Admin role required." }, { status: 403 });
    }
    const organizationId = String(body.organizationId || "");
    const status = body.status as OrgVerificationStatus;
    const notes = String(body.notes || "").trim();

    const updated = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: status,
          verificationNotes: notes || null,
          verifiedAt: status === "VERIFIED" ? new Date() : null,
          verifiedByAdminId: auth.user.id,
        },
      });
      if (status === "VERIFIED") {
        await tx.organizationDomain.updateMany({
          where: { organizationId },
          data: { verified: true },
        });
      }
      return org;
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "PLATFORM_ADMIN",
      organizationId,
      action: "ORGANIZATION_VERIFICATION_REVIEWED",
      resourceType: "Organization",
      resourceId: organizationId,
      metadata: { status, notes },
    });

    const admins = await prisma.organizationMembership.findMany({
      where: { organizationId, roleInOrg: "COMPANY_ADMIN" },
    });
    for (const adm of admins) {
      await createNotification({
        userId: adm.userId,
        type: "ORG_VERIFICATION_UPDATED",
        title: `Organization status: ${status}`,
        message: `${updated.name} verification status updated to ${status}.`,
        linkUrl: "/dashboard/company",
      });
    }

    return NextResponse.json({ organization: updated });
  }

  // Company Admin actions
  const organizationId = String(body.organizationId || "");
  const isOrgAdmin = auth.user.memberships.some(
    (m) =>
      m.organizationId === organizationId &&
      m.roleInOrg === "COMPANY_ADMIN" &&
      m.status === "APPROVED"
  );
  if (!isOrgAdmin && auth.user.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  if (action === "INVITE_HR") {
    const email = String(body.email || "").trim().toLowerCase();
    const designation = String(body.designation || "HR Recruiter").trim();
    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }
    const rawToken = generateSecureToken(16);
    const tokenHash = sha256String(rawToken);
    const invite = await prisma.organizationInvitation.create({
      data: {
        organizationId,
        email,
        designation,
        tokenHash,
        invitedBy: auth.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId,
      action: "HR_INVITATION_CREATED",
      resourceType: "OrganizationInvitation",
      resourceId: invite.id,
    });
    return NextResponse.json({ invite, rawToken });
  }

  if (action === "UPDATE_MEMBERSHIP") {
    const membershipId = String(body.membershipId || "");
    const status = body.status as MembershipStatus;
    const existingMembership = await prisma.organizationMembership.findFirst({
      where: { id: membershipId, organizationId },
    });
    if (!existingMembership) {
      return NextResponse.json(
        { error: "Membership not found in this organization." },
        { status: 404 }
      );
    }
    const updated = await prisma.organizationMembership.update({
      where: { id: existingMembership.id },
      data: {
        status,
        canIssueOffers: status === "APPROVED",
        canVerifyDocs: status === "APPROVED",
        canReqConsent: status === "APPROVED",
        approvedAt: status === "APPROVED" ? new Date() : null,
        approvedBy: auth.user.id,
      },
    });
    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId,
      action: "HR_MEMBERSHIP_UPDATED",
      resourceType: "OrganizationMembership",
      resourceId: membershipId,
      metadata: { status },
    });
    return NextResponse.json({ membership: updated });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
