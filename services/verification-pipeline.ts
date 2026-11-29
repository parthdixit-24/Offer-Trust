import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { parseOfferDocument } from "./document-parser";
import { runDuplicateDetection } from "./duplicate-detector";
import { evaluateOfferRisk } from "./risk-engine";
import { extractDomainFromEmail } from "@/lib/utils";

export async function runOfferVerificationPipeline(params: {
  documentId: string;
  buffer: Buffer;
  mimeType: string;
  actorUserId: string;
  actorRole: string;
}) {
  const doc = await prisma.offerDocument.findUnique({
    where: { id: params.documentId },
  });
  if (!doc) {
    throw new Error("Document record not found.");
  }

  // Step 4-6: Parse document & extract fields
  const parsed = await parseOfferDocument(params.buffer, params.mimeType);

  await prisma.offerDocument.update({
    where: { id: doc.id },
    data: {
      normalizedTextHash: parsed.normalizedTextHash,
      extractedText: parsed.rawText.slice(0, 20000),
      extractionMethod: parsed.extractionMethod,
      extractionConfidence: parsed.extractionConfidence,
      claimedCompanyName: doc.claimedCompanyName || parsed.fields.companyName,
      claimedJobTitle: doc.claimedJobTitle || parsed.fields.jobTitle,
      claimedOfferRef: doc.claimedOfferRef || parsed.fields.offerRef,
      claimedRecruiterEmail: doc.claimedRecruiterEmail || parsed.fields.recruiterEmail,
      claimedIssueDate: doc.claimedIssueDate || parsed.fields.issueDate,
      claimedJoiningDate: doc.claimedJoiningDate || parsed.fields.joiningDate,
      claimedAnnualCtc: doc.claimedAnnualCtc ?? parsed.fields.annualCtc,
      claimedFixedComp: doc.claimedFixedComp ?? parsed.fields.fixedSalary,
      claimedVariableComp:
        doc.claimedVariableComp ?? parsed.fields.variableCompensation,
      claimedJoiningBonus: doc.claimedJoiningBonus ?? parsed.fields.joiningBonus,
    },
  });

  await prisma.documentAnalysis.upsert({
    where: { documentId: doc.id },
    create: {
      documentId: doc.id,
      extractedFieldsJson: JSON.stringify(parsed.fields),
      ocrUsed: parsed.ocrUsed,
      ocrConfidence: parsed.ocrUsed ? parsed.extractionConfidence : null,
      textLength: parsed.rawText.length,
      status: parsed.extractionMethod === "INCOMPLETE" ? "INCOMPLETE" : "COMPLETED",
      errorMessage: parsed.errorMessage ?? null,
    },
    update: {
      extractedFieldsJson: JSON.stringify(parsed.fields),
      ocrUsed: parsed.ocrUsed,
      textLength: parsed.rawText.length,
      status: parsed.extractionMethod === "INCOMPLETE" ? "INCOMPLETE" : "COMPLETED",
      errorMessage: parsed.errorMessage ?? null,
    },
  });

  const effectiveOfferRef = doc.claimedOfferRef || parsed.fields.offerRef;
  const effectiveCompany = doc.claimedCompanyName || parsed.fields.companyName;
  const effectiveRecruiterEmail =
    doc.claimedRecruiterEmail || parsed.fields.recruiterEmail;
  const effectiveCtc = doc.claimedAnnualCtc ?? parsed.fields.annualCtc;
  const effectiveJobTitle = doc.claimedJobTitle || parsed.fields.jobTitle;

  // Step 7-9: Lookup authoritative offer & organization
  let matchedAuthoritativeOffer = null;
  if (effectiveOfferRef || parsed.fields.publicToken) {
    matchedAuthoritativeOffer = await prisma.offer.findFirst({
      where: {
        OR: [
          ...(effectiveOfferRef ? [{ offerRef: effectiveOfferRef }] : []),
          ...(parsed.fields.publicToken
            ? [{ publicToken: parsed.fields.publicToken }]
            : []),
        ],
      },
      include: {
        organization: { include: { domains: true } },
        versions: true,
        digitalSignatures: true,
      },
    });
  }

  let matchedOrgByDomainOrName = null;
  const emailDomain = effectiveRecruiterEmail
    ? extractDomainFromEmail(effectiveRecruiterEmail)
    : null;

  if (!matchedAuthoritativeOffer?.organization) {
    if (emailDomain) {
      const dom = await prisma.organizationDomain.findUnique({
        where: { domain: emailDomain },
        include: { organization: { include: { domains: true } } },
      });
      if (dom) matchedOrgByDomainOrName = dom.organization;
    }
    if (!matchedOrgByDomainOrName && effectiveCompany) {
      matchedOrgByDomainOrName = await prisma.organization.findFirst({
        where: { name: { contains: effectiveCompany } },
        include: { domains: true },
      });
    }
  }

  // Step 10: Duplicate Detection
  const dupOutcome = await runDuplicateDetection({
    documentId: doc.id,
    uploadedByUserId: doc.uploadedByUserId,
    sha256Hash: doc.sha256Hash,
    normalizedText: parsed.normalizedText,
    claimedOfferRef: effectiveOfferRef,
    claimedCompanyName: effectiveCompany,
    claimedAnnualCtc: effectiveCtc,
    claimedJobTitle: effectiveJobTitle,
  });

  for (const m of dupOutcome.matches) {
    await prisma.duplicateMatch.create({
      data: {
        sourceDocumentId: doc.id,
        matchedDocumentId: m.matchedDocumentId,
        matchLevel: m.matchLevel,
        similarityScore: m.similarityScore,
        category: m.category,
        details: m.details,
      },
    });
  }

  // Step 11-12: Risk Assessment
  const assessment = evaluateOfferRisk({
    rawText: parsed.rawText,
    fileSha256: doc.sha256Hash,
    extractionMethod: parsed.extractionMethod,
    fields: parsed.fields,
    manualOverrides: {
      companyName: doc.claimedCompanyName,
      jobTitle: doc.claimedJobTitle,
      offerRef: doc.claimedOfferRef,
      recruiterEmail: doc.claimedRecruiterEmail,
      annualCtc: doc.claimedAnnualCtc,
      fixedSalary: doc.claimedFixedComp,
      variableCompensation: doc.claimedVariableComp,
    },
    duplicateCategory: dupOutcome.category,
    matchedAuthoritativeOffer,
    matchedOrgByDomainOrName,
  });

  // Link offerId if matched
  if (matchedAuthoritativeOffer && !doc.offerId) {
    await prisma.offerDocument.update({
      where: { id: doc.id },
      data: { offerId: matchedAuthoritativeOffer.id },
    });
  }

  // Step 13: Save VerificationResult + RuleResults
  const verificationResult = await prisma.verificationResult.create({
    data: {
      documentId: doc.id,
      offerId: matchedAuthoritativeOffer?.id ?? doc.offerId ?? null,
      verificationStatus: assessment.verificationStatus,
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      documentIntegrityPass: assessment.documentIntegrityPass,
      issuerAuthStatus: assessment.issuerAuthStatus,
      signatureValid: assessment.signatureValid,
      duplicateCategory: dupOutcome.category,
      summaryExplanation: assessment.summaryExplanation,
      recommendedActionsJson: JSON.stringify(assessment.recommendedActions),
      ruleResults: {
        create: assessment.ruleResults.map((r) => ({
          ruleCode: r.ruleCode,
          ruleName: r.ruleName,
          triggered: r.triggered,
          weight: r.weight,
          severity: r.severity,
          explanation: r.explanation,
        })),
      },
    },
    include: { ruleResults: true },
  });

  await recordAuditEvent({
    actorId: params.actorUserId,
    actorRole: params.actorRole,
    organizationId: matchedAuthoritativeOffer?.organizationId ?? null,
    action: "OFFER_DOCUMENT_VERIFIED",
    resourceType: "OfferDocument",
    resourceId: doc.id,
    metadata: {
      verificationStatus: assessment.verificationStatus,
      riskScore: assessment.riskScore,
      duplicateCategory: dupOutcome.category,
    },
  });

  await createNotification({
    userId: doc.uploadedByUserId,
    type:
      assessment.verificationStatus === "SUSPICIOUS"
        ? "SUSPICIOUS_DOCUMENT"
        : "ANALYSIS_COMPLETED",
    title:
      assessment.verificationStatus === "SUSPICIOUS"
        ? "Suspicious indicators detected"
        : "Document analysis completed",
    message: `Analysis finished for ${doc.originalFilename} (Status: ${assessment.verificationStatus.replace(/_/g, " ")}).`,
    linkUrl: `/dashboard/candidate/offers/${doc.id}`,
  });

  return {
    verificationResult,
    parsed,
    duplicateOutcome: dupOutcome,
  };
}
