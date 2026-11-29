import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { companyRegisterSchema } from "@/lib/validation";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = companyRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid company registration." },
        { status: 400 }
      );
    }

    const email = parsed.data.representativeEmail.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const domain = parsed.data.businessDomain.trim().toLowerCase().replace(/^@/, "");
    const slugBase = parsed.data.organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;
    const passwordHash = await hashPassword(parsed.data.password);

    const { user, org } = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: "COMPANY_ADMIN",
          status: "ACTIVE",
          emailVerified: true,
          emailVerifiedAt: new Date(),
          profile: {
            create: {
              fullName: parsed.data.representativeName.trim(),
              designation: "Organization Administrator",
              acceptedTermsAt: new Date(),
            },
          },
          preferences: { create: {} },
        },
      });

      const createdOrg = await tx.organization.create({
        data: {
          name: parsed.data.organizationName.trim(),
          slug,
          website: parsed.data.website.trim(),
          primaryDomain: domain,
          industry: parsed.data.industry.trim(),
          companySize: parsed.data.companySize.trim(),
          registrationNumber: parsed.data.registrationNumber?.trim() || null,
          representativeName: parsed.data.representativeName.trim(),
          representativeEmail: email,
          verificationStatus: "PENDING",
          domains: {
            create: {
              domain,
              isPrimary: true,
              verified: false,
            },
          },
          memberships: {
            create: {
              userId: createdUser.id,
              roleInOrg: "COMPANY_ADMIN",
              designation: "Organization Administrator",
              status: "APPROVED",
              canIssueOffers: false,
              canVerifyDocs: true,
              canReqConsent: false,
              approvedAt: new Date(),
            },
          },
          verificationRequests: {
            create: {
              supportingNote: parsed.data.supportingNote?.trim() || "Initial organization registration.",
              status: "PENDING",
            },
          },
        },
      });

      return { user: createdUser, org: createdOrg };
    });

    await createSession(user.id);
    await recordAuditEvent({
      actorId: user.id,
      actorRole: "COMPANY_ADMIN",
      organizationId: org.id,
      action: "ORGANIZATION_REGISTERED",
      resourceType: "Organization",
      resourceId: org.id,
    });

    return NextResponse.json(
      { ok: true, redirectTo: "/dashboard/company" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Company register error:", err);
    return NextResponse.json({ error: "Company registration failed." }, { status: 500 });
  }
}
