import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import {
  calculateCompensationTotals,
  generateSignedOfferPdf,
} from "@/services/offer-generator";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  // Check if ID is an OfferDocument first
  const doc = await prisma.offerDocument.findUnique({
    where: { id },
    include: {
      analysis: true,
      verificationResults: {
        orderBy: { analyzedAt: "desc" },
        include: { ruleResults: true },
      },
      duplicateSource: true,
      offer: {
        include: {
          organization: {
            select: { name: true, primaryDomain: true, verificationStatus: true },
          },
          versions: { orderBy: { versionNumber: "desc" } },
          digitalSignatures: { orderBy: { versionNumber: "desc" } },
        },
      },
    },
  });

  if (doc) {
    const isOwner = doc.uploadedByUserId === auth.user.id;
    const isAdmin = auth.user.role === "PLATFORM_ADMIN";
    const orgIds = auth.user.memberships
      .filter((m) => m.status === "APPROVED")
      .map((m) => m.organizationId);
    const isOrgMember =
      doc.offer?.organizationId && orgIds.includes(doc.offer.organizationId);

    if (!isOwner && !isAdmin && !isOrgMember) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    return NextResponse.json({ kind: "DOCUMENT", document: doc });
  }

  // Otherwise check Offer
  const offer = await prisma.offer.findUnique({
    where: { id },
    include: {
      organization: {
        select: { name: true, primaryDomain: true, verificationStatus: true },
      },
      versions: { orderBy: { versionNumber: "desc" } },
      digitalSignatures: { orderBy: { versionNumber: "desc" } },
      verificationResults: {
        orderBy: { analyzedAt: "desc" },
        include: { ruleResults: true },
      },
    },
  });

  if (!offer) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  const isCandidateOwner =
    offer.candidateId === auth.user.id ||
    offer.candidateEmail === auth.user.email;
  const isAdmin = auth.user.role === "PLATFORM_ADMIN";
  const orgIds = auth.user.memberships
    .filter((m) => m.status === "APPROVED")
    .map((m) => m.organizationId);
  const isOrgMember =
    offer.organizationId && orgIds.includes(offer.organizationId);

  if (!isCandidateOwner && !isAdmin && !isOrgMember) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  return NextResponse.json({ kind: "OFFER", offer });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = await req.json();

  const offer = await prisma.offer.findUnique({
    where: { id },
    include: {
      organization: true,
      versions: { orderBy: { versionNumber: "desc" }, take: 1 },
    },
  });

  if (!offer || !offer.organizationId) {
    return NextResponse.json({ error: "Offer not found." }, { status: 404 });
  }

  const hasOrgAccess = auth.user.memberships.some(
    (m) =>
      m.organizationId === offer.organizationId && m.status === "APPROVED"
  );
  if (!hasOrgAccess) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  if (body.action === "REVOKE") {
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < 5) {
      return NextResponse.json(
        { error: "Revocation requires a documented reason (min 5 characters)." },
        { status: 400 }
      );
    }

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        status: "REVOKED",
        revocationReason: reason,
        revokedAt: new Date(),
      },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId: offer.organizationId,
      action: "OFFER_REVOKED",
      resourceType: "Offer",
      resourceId: offer.id,
      metadata: { offerRef: offer.offerRef, reason },
    });

    return NextResponse.json({ offer: updated });
  }

  if (body.action === "REVISE") {
    const latest = offer.versions[0];
    if (!latest || !offer.organization) {
      return NextResponse.json(
        { error: "Cannot revise offer without base version." },
        { status: 400 }
      );
    }

    const nextVersion = offer.currentVersion + 1;
    const annualFixed = Number(body.annualFixed ?? latest.annualFixed);
    const annualVariable = Number(body.annualVariable ?? latest.annualVariable);
    const joiningBonus = Number(body.joiningBonus ?? latest.joiningBonus);
    const jobTitle = String(body.jobTitle ?? latest.jobTitle);
    const workLocation = String(body.workLocation ?? latest.workLocation ?? "Bengaluru");

    const totals = calculateCompensationTotals({
      annualFixed,
      annualVariable,
      employerContributions: latest.employerContributions,
      joiningBonus,
      retentionBonus: latest.retentionBonus,
      esopValue: latest.esopValue,
    });

    const pdfResult = await generateSignedOfferPdf({
      offerRef: offer.offerRef,
      publicToken: offer.publicToken,
      versionNumber: nextVersion,
      organizationName: offer.organization.name,
      organizationDomain: offer.organization.primaryDomain,
      candidateName: offer.candidateName,
      candidateEmail: offer.candidateEmail,
      jobTitle,
      department: latest.department,
      employmentType: latest.employmentType,
      workLocation,
      issueDate: new Date(),
      joiningDate: latest.joiningDate,
      acceptanceDeadline: latest.acceptanceDeadline,
      reportingManager: latest.reportingManager,
      currency: latest.currency,
      annualFixed,
      annualVariable,
      joiningBonus,
      retentionBonus: latest.retentionBonus,
      employerContributions: latest.employerContributions,
      esopDetails: latest.esopDetails,
      esopValue: latest.esopValue,
    });

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        status: "ISSUED",
        currentVersion: nextVersion,
        versions: {
          create: {
            versionNumber: nextVersion,
            jobTitle,
            department: latest.department,
            employmentType: latest.employmentType,
            workLocation,
            issueDate: new Date(),
            joiningDate: latest.joiningDate,
            acceptanceDeadline: latest.acceptanceDeadline,
            reportingManager: latest.reportingManager,
            currency: latest.currency,
            annualFixed,
            annualVariable,
            joiningBonus,
            retentionBonus: latest.retentionBonus,
            employerContributions: latest.employerContributions,
            esopDetails: latest.esopDetails,
            esopValue: latest.esopValue,
            annualRecurringCtc: totals.annualRecurringCtc,
            firstYearTotal: totals.firstYearTotal,
            canonicalPayloadJson: pdfResult.canonicalPayload,
            pdfSha256: pdfResult.pdfSha256,
            pdfStoragePath: pdfResult.pdfStoragePath,
          },
        },
        digitalSignatures: {
          create: {
            versionNumber: nextVersion,
            keyId: pdfResult.signatureRecord.keyId,
            payloadHash: pdfResult.signatureRecord.payloadHash,
            signature: pdfResult.signatureRecord.signature,
            publicKeyPem: pdfResult.signatureRecord.publicKeyPem,
          },
        },
      },
      include: { versions: { orderBy: { versionNumber: "desc" } } },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      organizationId: offer.organizationId,
      action: "OFFER_VERSION_CREATED",
      resourceType: "Offer",
      resourceId: offer.id,
      metadata: { offerRef: offer.offerRef, version: nextVersion },
    });

    return NextResponse.json({ offer: updated });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
