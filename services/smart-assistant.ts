import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { verifyAuditChain } from "@/lib/audit";

export type AssistantSeverity = "INFO" | "REMINDER" | "WARNING" | "HIGH";

export interface AssistantRecommendation {
  id: string;
  role: UserRole;
  title: string;
  reason: string;
  severity: AssistantSeverity;
  suggestedAction: string;
  actionHref: string;
  resourceType: string;
  timestamp: string;
}

export interface CandidateContextInput {
  latestVerification?: {
    documentId: string;
    filename: string;
    status: string;
    duplicateCategory: string;
    riskScore: number;
    analyzedAt: string;
  } | null;
  pendingConsentsCount: number;
  upcomingDeadlinesCount: number;
  expiringSharesCount: number;
}

export interface HrContextInput {
  orgVerified: boolean;
  membershipApproved: boolean;
  pendingVerificationsCount: number;
  pendingConsentsCount: number;
}

export interface CompanyContextInput {
  orgStatus: string;
  pendingHrCount: number;
  suspendedHrCount: number;
  openFraudReportsCount: number;
}

export interface AdminContextInput {
  pendingOrgsCount: number;
  openFraudCasesCount: number;
  pendingAppealsCount: number;
  auditChainValid: boolean;
}

export function evaluateCandidateRules(
  ctx: CandidateContextInput
): AssistantRecommendation[] {
  const recs: AssistantRecommendation[] = [];
  const now = new Date().toISOString();

  if (ctx.latestVerification) {
    const v = ctx.latestVerification;
    if (v.status === "SIGNATURE_VERIFIED" || v.status === "VERIFIED_BY_ISSUER") {
      recs.push({
        id: `cand-verified-${v.documentId}`,
        role: "CANDIDATE",
        title: "Store Verified Offer in Secure Vault",
        reason: `"${v.filename}" passed cryptographic/issuer verification (${v.status.replace(/_/g, " ")}).`,
        severity: "INFO",
        suggestedAction: "Keep a copy in your encrypted Secure Vault and manage consent permissions.",
        actionHref: "/dashboard/candidate/vault-files",
        resourceType: "OfferDocument",
        timestamp: v.analyzedAt,
      });
    } else if (v.status === "SUSPICIOUS" || v.riskScore >= 46) {
      recs.push({
        id: `cand-risk-${v.documentId}`,
        role: "CANDIDATE",
        title: "Review High-Risk Indicators Before Acting",
        reason: `"${v.filename}" triggered heuristic risk indicators (Score: ${v.riskScore}/100) such as a manifest mismatch or payment request.`,
        severity: "HIGH",
        suggestedAction: "Inspect the explainable risk report, verify via the employer's official site, or submit a fraud report.",
        actionHref: `/dashboard/candidate/offers/${v.documentId}`,
        resourceType: "OfferDocument",
        timestamp: v.analyzedAt,
      });
    } else if (
      v.duplicateCategory === "EXISTING_UPLOAD" ||
      v.duplicateCategory === "PROBABLE_DUPLICATE"
    ) {
      recs.push({
        id: `cand-dup-${v.documentId}`,
        role: "CANDIDATE",
        title: "Existing Duplicate Upload Detected",
        reason: `"${v.filename}" matches a document you previously uploaded. Duplicate uploads by the same candidate are not treated as fraud.`,
        severity: "REMINDER",
        suggestedAction: "Open your existing verification record instead of re-uploading.",
        actionHref: `/dashboard/candidate/offers/${v.documentId}`,
        resourceType: "OfferDocument",
        timestamp: v.analyzedAt,
      });
    } else if (v.status === "UNVERIFIED") {
      recs.push({
        id: `cand-unver-${v.documentId}`,
        role: "CANDIDATE",
        title: "Request Independent Issuer Confirmation",
        reason: `The employer for "${v.filename}" is not registered on OfferTrust yet. Unregistered status does not prove fraud.`,
        severity: "WARNING",
        suggestedAction: "Request issuer verification or run a domain check in Scam Check.",
        actionHref: "/dashboard/candidate/scam-check",
        resourceType: "OfferDocument",
        timestamp: v.analyzedAt,
      });
    }
  }

  if (ctx.pendingConsentsCount > 0) {
    recs.push({
      id: "cand-pending-consents",
      role: "CANDIDATE",
      title: `${ctx.pendingConsentsCount} Pending Compensation Consent Request(s)`,
      reason: "An HR team requested access to selected compensation fields. You can approve only specific fields or reject.",
      severity: "WARNING",
      suggestedAction: "Review requester details, duration, and field permissions.",
      actionHref: "/dashboard/candidate/consent",
      resourceType: "ConsentRequest",
      timestamp: now,
    });
  }

  if (ctx.upcomingDeadlinesCount > 0) {
    recs.push({
      id: "cand-deadlines",
      role: "CANDIDATE",
      title: `${ctx.upcomingDeadlinesCount} Upcoming Recruitment Deadline(s)`,
      reason: "You have recruitment timeline events scheduled within the next 7 days.",
      severity: "REMINDER",
      suggestedAction: "Review deadlines or export .ics calendar reminders.",
      actionHref: "/dashboard/candidate/timeline",
      resourceType: "RecruitmentTimelineEvent",
      timestamp: now,
    });
  }

  if (ctx.expiringSharesCount > 0) {
    recs.push({
      id: "cand-expiring-shares",
      role: "CANDIDATE",
      title: `${ctx.expiringSharesCount} Document Share(s) Expiring Soon`,
      reason: "One or more active document share links will expire within 48 hours.",
      severity: "INFO",
      suggestedAction: "Review or revoke active document shares.",
      actionHref: "/dashboard/candidate/shared",
      resourceType: "DocumentShare",
      timestamp: now,
    });
  }

  return recs;
}

export function evaluateHrRules(ctx: HrContextInput): AssistantRecommendation[] {
  const recs: AssistantRecommendation[] = [];
  const now = new Date().toISOString();

  if (!ctx.membershipApproved || !ctx.orgVerified) {
    recs.push({
      id: "hr-restricted",
      role: "HR",
      title: "Organization & Membership Approval Required",
      reason: "Offer issuance and compensation consent requests require an approved HR membership in a verified organization.",
      severity: "HIGH",
      suggestedAction: "Wait for your Company Admin and Platform Admin verification to complete.",
      actionHref: "/dashboard/hr/security",
      resourceType: "OrganizationMembership",
      timestamp: now,
    });
  }

  if (ctx.pendingVerificationsCount > 0) {
    recs.push({
      id: "hr-ver-reqs",
      role: "HR",
      title: `${ctx.pendingVerificationsCount} Candidate Verification Request(s) Pending`,
      reason: "Candidates have requested confirmation for offers claimed to originate from your organization.",
      severity: "WARNING",
      suggestedAction: "Confirm authentic offers or dispute forged documents.",
      actionHref: "/dashboard/hr/requests",
      resourceType: "VerificationRequest",
      timestamp: now,
    });
  }

  if (ctx.pendingConsentsCount > 0) {
    recs.push({
      id: "hr-consents",
      role: "HR",
      title: `${ctx.pendingConsentsCount} Awaiting Candidate Consent`,
      reason: "Compensation fields remain encrypted until the candidate explicitly approves your request.",
      severity: "INFO",
      suggestedAction: "Monitor consent status or proceed with non-compensation onboarding steps.",
      actionHref: "/dashboard/hr/consent",
      resourceType: "ConsentRequest",
      timestamp: now,
    });
  }

  return recs;
}

export function evaluateCompanyRules(
  ctx: CompanyContextInput
): AssistantRecommendation[] {
  const recs: AssistantRecommendation[] = [];
  const now = new Date().toISOString();

  if (ctx.orgStatus !== "VERIFIED") {
    recs.push({
      id: "co-pending-verify",
      role: "COMPANY_ADMIN",
      title: `Organization Verification Status: ${ctx.orgStatus}`,
      reason: "Your organization must be verified by a Platform Administrator before HR members can issue signed offers.",
      severity: "WARNING",
      suggestedAction: "Review your organization domain and onboarding details.",
      actionHref: "/dashboard/company",
      resourceType: "Organization",
      timestamp: now,
    });
  }

  if (ctx.pendingHrCount > 0) {
    recs.push({
      id: "co-pending-hr",
      role: "COMPANY_ADMIN",
      title: `${ctx.pendingHrCount} Pending HR Approval(s)`,
      reason: "New HR accounts requested membership in your organization.",
      severity: "WARNING",
      suggestedAction: "Verify their corporate identity and approve or reject membership.",
      actionHref: "/dashboard/company#team",
      resourceType: "OrganizationMembership",
      timestamp: now,
    });
  }

  if (ctx.openFraudReportsCount > 0) {
    recs.push({
      id: "co-fraud",
      role: "COMPANY_ADMIN",
      title: `${ctx.openFraudReportsCount} Fraud Report(s) Involving Your Organization`,
      reason: "Review potential impersonation or suspicious activity linked to your company name.",
      severity: "HIGH",
      suggestedAction: "Coordinate with Platform Administration and review recent audit logs.",
      actionHref: "/dashboard/company",
      resourceType: "FraudReport",
      timestamp: now,
    });
  }

  return recs;
}

export function evaluateAdminRules(
  ctx: AdminContextInput
): AssistantRecommendation[] {
  const recs: AssistantRecommendation[] = [];
  const now = new Date().toISOString();

  if (!ctx.auditChainValid) {
    recs.push({
      id: "adm-audit-broken",
      role: "PLATFORM_ADMIN",
      title: "Audit Hash Chain Integrity Warning",
      reason: "The sequential SHA-256 audit log verification detected a mismatch.",
      severity: "HIGH",
      suggestedAction: "Inspect the Audit Trail immediately for unauthorized tampering.",
      actionHref: "/dashboard/admin#audit",
      resourceType: "AuditLog",
      timestamp: now,
    });
  }

  if (ctx.pendingOrgsCount > 0) {
    recs.push({
      id: "adm-pending-orgs",
      role: "PLATFORM_ADMIN",
      title: `${ctx.pendingOrgsCount} Organization Application(s) Pending Review`,
      reason: "Organizations cannot issue verified offers until an administrator completes manual verification.",
      severity: "WARNING",
      suggestedAction: "Verify domain ownership and business details in the Organization Queue.",
      actionHref: "/dashboard/admin#orgs",
      resourceType: "Organization",
      timestamp: now,
    });
  }

  if (ctx.openFraudCasesCount > 0) {
    recs.push({
      id: "adm-fraud-cases",
      role: "PLATFORM_ADMIN",
      title: `${ctx.openFraudCasesCount} Open Fraud Investigation(s)`,
      reason: "Submitted fraud cases require evidence review and a documented decision.",
      severity: "HIGH",
      suggestedAction: "Inspect hashed evidence and record an investigation decision.",
      actionHref: "/dashboard/admin#fraud",
      resourceType: "FraudCase",
      timestamp: now,
    });
  }

  if (ctx.pendingAppealsCount > 0) {
    recs.push({
      id: "adm-appeals",
      role: "PLATFORM_ADMIN",
      title: `${ctx.pendingAppealsCount} Pending Trust Registry Appeal(s)`,
      reason: "Affected parties submitted appeals requesting review or correction of registry entries.",
      severity: "REMINDER",
      suggestedAction: "Review appeal justification and update registry status if warranted.",
      actionHref: "/dashboard/admin#registry",
      resourceType: "Appeal",
      timestamp: now,
    });
  }

  return recs;
}

export async function getSmartAssistantForUser(params: {
  userId: string;
  role: UserRole;
  memberships: Array<{
    organizationId: string;
    status: string;
    organization: { verificationStatus: string };
  }>;
}): Promise<AssistantRecommendation[]> {
  if (params.role === "CANDIDATE") {
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
    const in48Hours = new Date(now.getTime() + 48 * 3600 * 1000);

    const [latestDoc, pendingConsentsCount, upcomingDeadlinesCount, expiringSharesCount] =
      await Promise.all([
        prisma.offerDocument.findFirst({
          where: { uploadedByUserId: params.userId },
          orderBy: { createdAt: "desc" },
          include: {
            verificationResults: { orderBy: { analyzedAt: "desc" }, take: 1 },
          },
        }),
        prisma.consentRequest.count({
          where: { candidateId: params.userId, status: "PENDING" },
        }),
        prisma.recruitmentTimelineEvent.count({
          where: {
            userId: params.userId,
            eventDate: { gte: now, lte: in7Days },
          },
        }),
        prisma.documentShare.count({
          where: {
            createdById: params.userId,
            revokedAt: null,
            expiresAt: { gt: now, lte: in48Hours },
          },
        }),
      ]);

    const latestVr = latestDoc?.verificationResults[0];
    return evaluateCandidateRules({
      latestVerification: latestDoc && latestVr
        ? {
            documentId: latestDoc.id,
            filename: latestDoc.originalFilename,
            status: latestVr.verificationStatus,
            duplicateCategory: latestVr.duplicateCategory,
            riskScore: latestVr.riskScore,
            analyzedAt: latestVr.analyzedAt.toISOString(),
          }
        : null,
      pendingConsentsCount,
      upcomingDeadlinesCount,
      expiringSharesCount,
    });
  }

  if (params.role === "HR") {
    const approved = params.memberships.find((m) => m.status === "APPROVED");
    const orgIds = params.memberships
      .filter((m) => m.status === "APPROVED")
      .map((m) => m.organizationId);

    const [pendingVerificationsCount, pendingConsentsCount] = await Promise.all([
      orgIds.length > 0
        ? prisma.verificationRequest.count({
            where: { organizationId: { in: orgIds }, status: "PENDING" },
          })
        : 0,
      prisma.consentRequest.count({
        where: { requesterUserId: params.userId, status: "PENDING" },
      }),
    ]);

    return evaluateHrRules({
      orgVerified: approved?.organization.verificationStatus === "VERIFIED",
      membershipApproved: Boolean(approved),
      pendingVerificationsCount,
      pendingConsentsCount,
    });
  }

  if (params.role === "COMPANY_ADMIN") {
    const membership = params.memberships[0];
    if (!membership) return [];
    const orgId = membership.organizationId;
    const [pendingHrCount, suspendedHrCount, openFraudReportsCount] =
      await Promise.all([
        prisma.organizationMembership.count({
          where: { organizationId: orgId, status: "PENDING" },
        }),
        prisma.organizationMembership.count({
          where: { organizationId: orgId, status: "SUSPENDED" },
        }),
        prisma.fraudReport.count({
          where: { organizationId: orgId },
        }),
      ]);

    return evaluateCompanyRules({
      orgStatus: membership.organization.verificationStatus,
      pendingHrCount,
      suspendedHrCount,
      openFraudReportsCount,
    });
  }

  // PLATFORM_ADMIN
  const [pendingOrgsCount, openFraudCasesCount, pendingAppealsCount, chain] =
    await Promise.all([
      prisma.organization.count({ where: { verificationStatus: "PENDING" } }),
      prisma.fraudCase.count({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "INVESTIGATION_IN_PROGRESS"] } },
      }),
      prisma.appeal.count({ where: { status: "SUBMITTED" } }),
      verifyAuditChain(),
    ]);

  return evaluateAdminRules({
    pendingOrgsCount,
    openFraudCasesCount,
    pendingAppealsCount,
    auditChainValid: chain.valid,
  });
}
