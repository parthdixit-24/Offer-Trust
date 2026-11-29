import { describe, it, expect } from "vitest";
import {
  evaluateCandidateRules,
  evaluateHrRules,
  evaluateCompanyRules,
  evaluateAdminRules,
} from "@/services/smart-assistant";

describe("OfferTrust Smart Assistant — Contextual Rule Engine", () => {
  it("recommends Secure Vault for verified offers and fraud review for high-risk offers", () => {
    const verifiedRecs = evaluateCandidateRules({
      latestVerification: {
        documentId: "doc-1",
        filename: "offer.pdf",
        status: "SIGNATURE_VERIFIED",
        duplicateCategory: "NONE",
        riskScore: 0,
        analyzedAt: new Date().toISOString(),
      },
      pendingConsentsCount: 1,
      upcomingDeadlinesCount: 0,
      expiringSharesCount: 0,
    });
    expect(verifiedRecs.some((r) => r.id === "cand-verified-doc-1")).toBe(true);
    expect(verifiedRecs.some((r) => r.id === "cand-pending-consents")).toBe(true);

    const riskyRecs = evaluateCandidateRules({
      latestVerification: {
        documentId: "doc-2",
        filename: "tampered.pdf",
        status: "SUSPICIOUS",
        duplicateCategory: "CONFLICTING_OFFER_RECORD",
        riskScore: 75,
        analyzedAt: new Date().toISOString(),
      },
      pendingConsentsCount: 0,
      upcomingDeadlinesCount: 1,
      expiringSharesCount: 1,
    });
    expect(riskyRecs.some((r) => r.severity === "HIGH")).toBe(true);
    expect(riskyRecs.some((r) => r.id === "cand-deadlines")).toBe(true);
    expect(riskyRecs.some((r) => r.id === "cand-expiring-shares")).toBe(true);
  });

  it("generates role-specific recommendations for HR, Company Admin, and Platform Admin", () => {
    const hrRecs = evaluateHrRules({
      orgVerified: false,
      membershipApproved: false,
      pendingVerificationsCount: 2,
      pendingConsentsCount: 1,
    });
    expect(hrRecs.some((r) => r.id === "hr-restricted")).toBe(true);
    expect(hrRecs.some((r) => r.id === "hr-ver-reqs")).toBe(true);

    const coRecs = evaluateCompanyRules({
      orgStatus: "PENDING",
      pendingHrCount: 1,
      suspendedHrCount: 0,
      openFraudReportsCount: 1,
    });
    expect(coRecs.length).toBe(3);

    const adminRecs = evaluateAdminRules({
      pendingOrgsCount: 1,
      openFraudCasesCount: 2,
      pendingAppealsCount: 1,
      auditChainValid: false,
    });
    expect(adminRecs.some((r) => r.id === "adm-audit-broken" && r.severity === "HIGH")).toBe(true);
    expect(adminRecs.length).toBe(4);
  });
});
