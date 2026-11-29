import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { hrRegisterSchema } from "@/lib/validation";
import { sha256String } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = hrRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid HR registration data." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    let org = await prisma.organization.findFirst({
      where: { name: { contains: parsed.data.companyName.trim() } },
    });

    let membershipStatus: "PENDING" | "APPROVED" = "PENDING";
    let inviteId: string | null = null;

    if (parsed.data.invitationToken) {
      const tokenHash = sha256String(parsed.data.invitationToken.trim());
      const invite = await prisma.organizationInvitation.findUnique({
        where: { tokenHash },
      });
      if (!invite || invite.usedAt || invite.expiresAt <= new Date()) {
        return NextResponse.json(
          { error: "Invalid or expired invitation token." },
          { status: 400 }
        );
      }
      org = await prisma.organization.findUnique({
        where: { id: invite.organizationId },
      });
      membershipStatus = "APPROVED";
      inviteId = invite.id;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: "HR",
          status: "ACTIVE",
          emailVerified: true,
          emailVerifiedAt: new Date(),
          profile: {
            create: {
              fullName: parsed.data.fullName.trim(),
              designation: parsed.data.designation.trim(),
              acceptedTermsAt: new Date(),
            },
          },
          preferences: { create: {} },
        },
      });

      if (org) {
        await tx.organizationMembership.create({
          data: {
            organizationId: org.id,
            userId: created.id,
            roleInOrg: "HR",
            designation: parsed.data.designation.trim(),
            status: membershipStatus,
            canIssueOffers: membershipStatus === "APPROVED",
            canVerifyDocs: membershipStatus === "APPROVED",
            canReqConsent: membershipStatus === "APPROVED",
            approvedAt: membershipStatus === "APPROVED" ? new Date() : null,
          },
        });
      }

      if (inviteId) {
        await tx.organizationInvitation.update({
          where: { id: inviteId },
          data: { usedAt: new Date() },
        });
      }

      return created;
    });

    await createSession(user.id);
    await recordAuditEvent({
      actorId: user.id,
      actorRole: "HR",
      organizationId: org?.id ?? null,
      action: "HR_REGISTERED",
      resourceType: "User",
      resourceId: user.id,
      metadata: { membershipStatus },
    });

    return NextResponse.json(
      { ok: true, redirectTo: "/dashboard/hr" },
      { status: 201 }
    );
  } catch (err) {
    console.error("HR register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
