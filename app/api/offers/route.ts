import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createOfferSchema } from "@/lib/validation";
import {
  generateOfferRef,
  generateSecureToken,
  sha256String,
} from "@/lib/crypto";
import {
  calculateCompensationTotals,
  generateSignedOfferPdf,
} from "@/services/offer-generator";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "CANDIDATE") {
    const [documents, claimedOffers] = await Promise.all([
      prisma.offerDocument.findMany({
        where: { uploadedByUserId: auth.user.id },
        orderBy: { createdAt: "desc" },
        include: {
          verificationResults: {
            orderBy: { analyzedAt: "desc" },
            take: 1,
            include: { ruleResults: true },
          },
          offer: {
            include: {
              organization: { select: { name: true, verificationStatus: true } },
            },
          },
        },
      }),
      prisma.offer.findMany({
        where: {
          OR: [
            { candidateId: auth.user.id },
            { candidateEmail: auth.user.email },
          ],
        },
        orderBy: { createdAt: "desc" },
        include: {
          organization: {
            select: { name: true, primaryDomain: true, verificationStatus: true },
          },
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          digitalSignatures: { orderBy: { versionNumber: "desc" }, take: 1 },
        },
      }),
    ]);

    return NextResponse.json({ documents, offers: claimedOffers });
  }

  if (auth.user.role === "HR" || auth.user.role === "COMPANY_ADMIN") {
    const orgIds = auth.user.memberships
      .filter((m) => m.status === "APPROVED")
      .map((m) => m.organizationId);

    const offers = await prisma.offer.findMany({
      where: { organizationId: { in: orgIds } },
      orderBy: { createdAt: "desc" },
      include: {
        organization: { select: { name: true, verificationStatus: true } },
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
        digitalSignatures: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    });

    return NextResponse.json({ offers });
  }

  // PLATFORM_ADMIN
  const offers = await prisma.offer.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      organization: { select: { name: true, verificationStatus: true } },
      versions: { orderBy: { versionNumber: "desc" }, take: 1 },
    },
  });
  return NextResponse.json({ offers });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const membership = auth.user.memberships.find(
    (m) =>
      m.status === "APPROVED" &&
      m.canIssueOffers &&
      m.organization.verificationStatus === "VERIFIED"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          "Your HR account must have approved membership in a verified organization to issue offers.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createOfferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid offer payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const offerRef = generateOfferRef();
    const publicToken = generateSecureToken(24);
    const rawClaimToken = generateSecureToken(16);
    const claimTokenHash = sha256String(rawClaimToken);

    const issueDate = new Date(d.issueDate);
    const joiningDate = d.joiningDate ? new Date(d.joiningDate) : null;
    const acceptanceDeadline = d.acceptanceDeadline
      ? new Date(d.acceptanceDeadline)
      : null;

    const isIssue = d.action === "ISSUE";
    const totals = calculateCompensationTotals({
      annualFixed: d.annualFixed,
      annualVariable: d.annualVariable,
      employerContributions: d.employerContributions,
      joiningBonus: d.joiningBonus,
      retentionBonus: d.retentionBonus,
      esopValue: d.esopValue,
    });

    let pdfResult: Awaited<ReturnType<typeof generateSignedOfferPdf>> | null =
      null;
    if (isIssue) {
      pdfResult = await generateSignedOfferPdf({
        offerRef,
        publicToken,
        versionNumber: 1,
        organizationName: membership.organization.name,
        organizationDomain: membership.organization.primaryDomain,
        candidateName: d.candidateName,
        candidateEmail: d.candidateEmail.toLowerCase(),
        jobTitle: d.jobTitle,
        department: d.department,
        employmentType: d.employmentType,
        workLocation: d.workLocation,
        issueDate,
        joiningDate,
        acceptanceDeadline,
        reportingManager: d.reportingManager,
        currency: d.currency,
        annualFixed: d.annualFixed,
        annualVariable: d.annualVariable,
        joiningBonus: d.joiningBonus,
        retentionBonus: d.retentionBonus,
        employerContributions: d.employerContributions,
        esopDetails: d.esopDetails,
        esopValue: d.esopValue,
        otherBenefits: d.otherBenefits,
      });
    }

    const matchedCandidate = await prisma.user.findUnique({
      where: { email: d.candidateEmail.toLowerCase() },
      select: { id: true },
    });

    const offer = await prisma.offer.create({
      data: {
        offerRef,
        publicToken,
        claimTokenHash,
        organizationId: membership.organizationId,
        claimedCompanyName: membership.organization.name,
        candidateId: matchedCandidate?.id ?? null,
        candidateName: d.candidateName,
        candidateEmail: d.candidateEmail.toLowerCase(),
        issuedByUserId: auth.user.id,
        status: isIssue ? "ISSUED" : "DRAFT",
        currentVersion: 1,
        isPlatformIssued: true,
        versions: {
          create: {
            versionNumber: 1,
            jobTitle: d.jobTitle,
            department: d.department || null,
            employmentType: d.employmentType,
            workLocation: d.workLocation,
            issueDate,
            joiningDate,
            acceptanceDeadline,
            reportingManager: d.reportingManager || null,
            currency: d.currency,
            annualFixed: d.annualFixed,
            annualVariable: d.annualVariable,
            joiningBonus: d.joiningBonus,
            retentionBonus: d.retentionBonus,
            employerContributions: d.employerContributions,
            esopDetails: d.esopDetails || null,
            esopValue: d.esopValue,
            otherBenefits: d.otherBenefits || null,
            annualRecurringCtc: totals.annualRecurringCtc,
            firstYearTotal: totals.firstYearTotal,
            canonicalPayloadJson: pdfResult?.canonicalPayload ?? null,
            pdfSha256: pdfResult?.pdfSha256 ?? null,
            pdfStoragePath: pdfResult?.pdfStoragePath ?? null,
          },
        },
        ...(pdfResult
          ? {
              digitalSignatures: {
                create: {
                  versionNumber: 1,
                  keyId: pdfResult.signatureRecord.keyId,
                  payloadHash: pdfResult.signatureRecord.payloadHash,
                  signature: pdfResult.signatureRecord.signature,
                  publicKeyPem: pdfResult.signatureRecord.publicKeyPem,
                },
              },
            }
          : {}),
      },
      include: {
        versions: true,
        digitalSignatures: true,
      },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId: membership.organizationId,
      action: isIssue ? "OFFER_ISSUED" : "OFFER_DRAFT_CREATED",
      resourceType: "Offer",
      resourceId: offer.id,
      metadata: { offerRef, version: 1 },
    });

    if (isIssue && matchedCandidate) {
      await createNotification({
        userId: matchedCandidate.id,
        type: "NEW_ISSUED_OFFER",
        title: "New digitally issued offer received",
        message: `${membership.organization.name} issued Offer ${offerRef} for ${d.jobTitle}.`,
        linkUrl: "/dashboard/candidate",
      });
    }

    return NextResponse.json(
      {
        offer,
        claimToken: isIssue ? rawClaimToken : null,
        qrDataUrl: pdfResult?.qrPngDataUrl ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create offer error:", err);
    return NextResponse.json(
      { error: "Failed to create offer." },
      { status: 500 }
    );
  }
}
