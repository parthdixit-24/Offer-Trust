import { DuplicateCategory, VerificationStatus } from "@prisma/client";
import { verifyCanonicalSignature } from "@/lib/crypto";
import { extractDomainFromEmail } from "@/lib/utils";
import { ExtractedOfferFields } from "./document-parser";

export interface RiskRuleConfig {
  code: string;
  name: string;
  weight: number;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export const RISK_RULES_CONFIG: Record<string, RiskRuleConfig> = {
  CRYPTO_SIGNATURE_MISMATCH: {
    code: "CRYPTO_SIGNATURE_MISMATCH",
    name: "Cryptographic Signature / Hash Mismatch",
    weight: 40,
    severity: "CRITICAL",
  },
  ISSUER_RECORD_MISMATCH: {
    code: "ISSUER_RECORD_MISMATCH",
    name: "Issuer-Confirmed Record Mismatch",
    weight: 35,
    severity: "CRITICAL",
  },
  REVOKED_OR_EXPIRED_OFFER: {
    code: "REVOKED_OR_EXPIRED_OFFER",
    name: "Revoked or Expired Offer Identifier",
    weight: 35,
    severity: "HIGH",
  },
  CONFLICTING_OFFER_REFERENCE: {
    code: "CONFLICTING_OFFER_REFERENCE",
    name: "Conflicting Documents for Same Offer Reference",
    weight: 25,
    severity: "HIGH",
  },
  PAYMENT_REQUEST_DETECTED: {
    code: "PAYMENT_REQUEST_DETECTED",
    name: "Recruitment / Security Deposit Payment Request",
    weight: 25,
    severity: "HIGH",
  },
  UNVERIFIED_RECRUITER: {
    code: "UNVERIFIED_RECRUITER",
    name: "Unverified Recruiter or Unregistered Employer",
    weight: 15,
    severity: "MEDIUM",
  },
  EMAIL_DOMAIN_MISMATCH: {
    code: "EMAIL_DOMAIN_MISMATCH",
    name: "Recruiter Email Domain Inconsistent with Organization",
    weight: 15,
    severity: "MEDIUM",
  },
  COMPENSATION_INCONSISTENCY: {
    code: "COMPENSATION_INCONSISTENCY",
    name: "Compensation Arithmetic Inconsistency",
    weight: 10,
    severity: "MEDIUM",
  },
  SUSPICIOUS_URL_DETECTED: {
    code: "SUSPICIOUS_URL_DETECTED",
    name: "Suspicious or Shortened URL Detected",
    weight: 10,
    severity: "MEDIUM",
  },
  MISSING_IMPORTANT_FIELDS: {
    code: "MISSING_IMPORTANT_FIELDS",
    name: "Missing Important Offer Metadata Fields",
    weight: 5,
    severity: "LOW",
  },
};

export interface RuleEvaluation {
  ruleCode: string;
  ruleName: string;
  triggered: boolean;
  weight: number;
  severity: string;
  explanation: string;
}

export interface RiskAssessmentInput {
  rawText: string;
  fileSha256: string;
  extractionMethod: "PDF_TEXT" | "OCR_TESSERACT" | "INCOMPLETE";
  fields: ExtractedOfferFields;
  manualOverrides: {
    companyName?: string | null;
    jobTitle?: string | null;
    offerRef?: string | null;
    recruiterEmail?: string | null;
    annualCtc?: number | null;
    fixedSalary?: number | null;
    variableCompensation?: number | null;
  };
  duplicateCategory: DuplicateCategory;
  matchedAuthoritativeOffer: {
    id: string;
    offerRef: string;
    status: string;
    claimedCompanyName: string;
    organization?: {
      name: string;
      primaryDomain: string;
      verificationStatus: string;
      domains: Array<{ domain: string }>;
    } | null;
    versions: Array<{
      versionNumber: number;
      annualRecurringCtc: number;
      annualFixed: number;
      pdfSha256: string | null;
      canonicalPayloadJson: string | null;
    }>;
    digitalSignatures: Array<{
      versionNumber: number;
      signature: string;
      publicKeyPem: string;
    }>;
  } | null;
  matchedOrgByDomainOrName: {
    id: string;
    name: string;
    primaryDomain: string;
    verificationStatus: string;
    domains: Array<{ domain: string }>;
  } | null;
}

export interface RiskAssessmentOutput {
  riskScore: number;
  riskLevel: "LOW" | "MODERATE" | "SUSPICIOUS" | "HIGH";
  verificationStatus: VerificationStatus;
  documentIntegrityPass: boolean | null;
  issuerAuthStatus: string;
  signatureValid: boolean | null;
  ruleResults: RuleEvaluation[];
  summaryExplanation: string;
  recommendedActions: string[];
}

const PAYMENT_KEYWORDS = [
  "security deposit",
  "training fee",
  "registration fee",
  "processing fee",
  "laptop deposit",
  "refundable deposit",
  "pay via upi",
  "wire transfer before joining",
  "onboarding fee",
];

const SHORTENED_URL_REGEX = /(https?:\/\/(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly)\/\S+)/i;

export function evaluateOfferRisk(input: RiskAssessmentInput): RiskAssessmentOutput {
  const results: RuleEvaluation[] = [];
  const lowerText = input.rawText.toLowerCase();

  const effectiveCompany =
    input.manualOverrides.companyName || input.fields.companyName || "";
  const effectiveRecruiterEmail =
    input.manualOverrides.recruiterEmail || input.fields.recruiterEmail || "";
  const effectiveCtc =
    input.manualOverrides.annualCtc ?? input.fields.annualCtc ?? null;
  const effectiveFixed =
    input.manualOverrides.fixedSalary ?? input.fields.fixedSalary ?? null;
  const effectiveVar =
    input.manualOverrides.variableCompensation ??
    input.fields.variableCompensation ??
    0;

  let documentIntegrityPass: boolean | null = null;
  let signatureValid: boolean | null = null;
  let issuerAuthStatus = "UNREGISTERED_OR_UNVERIFIED";

  // 1. Authoritative offer comparison & cryptographic signature check
  if (input.matchedAuthoritativeOffer) {
    const authOffer = input.matchedAuthoritativeOffer;
    const sortedVersions = [...authOffer.versions].sort(
      (a, b) => b.versionNumber - a.versionNumber
    );
    const latestVersion = sortedVersions[0];
    const matchedVersion =
      sortedVersions.find(
        (v) => v.pdfSha256 && v.pdfSha256 === input.fileSha256
      ) ?? latestVersion;

    const latestSig = [...authOffer.digitalSignatures].sort(
      (a, b) => b.versionNumber - a.versionNumber
    )[0];
    const matchedSig =
      authOffer.digitalSignatures.find(
        (s) => s.versionNumber === matchedVersion?.versionNumber
      ) ?? latestSig;

    issuerAuthStatus =
      authOffer.organization?.verificationStatus === "VERIFIED"
        ? "VERIFIED_ORGANIZATION"
        : "REGISTERED_ORGANIZATION";

    if (matchedSig && matchedVersion?.canonicalPayloadJson) {
      signatureValid = verifyCanonicalSignature(
        matchedVersion.canonicalPayloadJson,
        matchedSig.signature,
        matchedSig.publicKeyPem
      );
    }

    const hashMatchesVersion = authOffer.versions.some(
      (v) => v.pdfSha256 && v.pdfSha256 === input.fileSha256
    );
    documentIntegrityPass = hashMatchesVersion;

    const ctcMismatch =
      effectiveCtc !== null &&
      matchedVersion &&
      Math.abs(effectiveCtc - matchedVersion.annualRecurringCtc) > 100;

    if (!hashMatchesVersion || signatureValid === false) {
      const rule = RISK_RULES_CONFIG.CRYPTO_SIGNATURE_MISMATCH;
      results.push({
        ruleCode: rule.code,
        ruleName: rule.name,
        triggered: true,
        weight: rule.weight,
        severity: rule.severity,
        explanation:
          "Uploaded document SHA-256 hash does not match the issuer-signed PDF manifest for this Offer Reference.",
      });
    }

    if (ctcMismatch) {
      const rule = RISK_RULES_CONFIG.ISSUER_RECORD_MISMATCH;
      results.push({
        ruleCode: rule.code,
        ruleName: rule.name,
        triggered: true,
        weight: rule.weight,
        severity: rule.severity,
        explanation: `Document compensation (${effectiveCtc}) differs from the authoritative issuer record (${matchedVersion.annualRecurringCtc}).`,
      });
    }

    if (authOffer.status === "REVOKED" || authOffer.status === "EXPIRED") {
      const rule = RISK_RULES_CONFIG.REVOKED_OR_EXPIRED_OFFER;
      results.push({
        ruleCode: rule.code,
        ruleName: rule.name,
        triggered: true,
        weight: rule.weight,
        severity: rule.severity,
        explanation: `This offer record is marked as ${authOffer.status} by the issuing organization.`,
      });
    }
  }

  // 2. Conflicting offer reference across uploads
  if (input.duplicateCategory === "CONFLICTING_OFFER_RECORD") {
    const rule = RISK_RULES_CONFIG.CONFLICTING_OFFER_REFERENCE;
    results.push({
      ruleCode: rule.code,
      ruleName: rule.name,
      triggered: true,
      weight: rule.weight,
      severity: rule.severity,
      explanation:
        "Multiple documents with differing compensation or role details claim the same offer reference.",
    });
  }

  // 3. Payment request scam phrases
  const foundPaymentKeyword = PAYMENT_KEYWORDS.find((kw) => lowerText.includes(kw));
  if (foundPaymentKeyword) {
    const rule = RISK_RULES_CONFIG.PAYMENT_REQUEST_DETECTED;
    results.push({
      ruleCode: rule.code,
      ruleName: rule.name,
      triggered: true,
      weight: rule.weight,
      severity: rule.severity,
      explanation: `Document contains payment-related phrasing ("${foundPaymentKeyword}"), which is a common indicator of recruitment scams.`,
    });
  }

  // 4. Organization & Recruiter Email Domain check (skip if cryptographically verified manifest)
  const isCryptographicallyVerified =
    documentIntegrityPass === true && signatureValid === true;
  const knownOrg =
    input.matchedAuthoritativeOffer?.organization ?? input.matchedOrgByDomainOrName;
  const emailDomain = effectiveRecruiterEmail
    ? extractDomainFromEmail(effectiveRecruiterEmail)
    : null;

  if (!knownOrg || knownOrg.verificationStatus !== "VERIFIED") {
    const rule = RISK_RULES_CONFIG.UNVERIFIED_RECRUITER;
    results.push({
      ruleCode: rule.code,
      ruleName: rule.name,
      triggered: true,
      weight: rule.weight,
      severity: rule.severity,
      explanation: knownOrg
        ? "Issuing organization is not yet verified on OfferTrust. Manual verification is recommended."
        : "Employer is not registered on OfferTrust. Unregistered status alone does not prove fraud.",
    });
  } else if (emailDomain && !isCryptographicallyVerified) {
    const allowedDomains = new Set([
      knownOrg.primaryDomain.toLowerCase(),
      ...knownOrg.domains.map((d) => d.domain.toLowerCase()),
    ]);
    if (!allowedDomains.has(emailDomain)) {
      const rule = RISK_RULES_CONFIG.EMAIL_DOMAIN_MISMATCH;
      results.push({
        ruleCode: rule.code,
        ruleName: rule.name,
        triggered: true,
        weight: rule.weight,
        severity: rule.severity,
        explanation: `Recruiter email domain (@${emailDomain}) does not match ${knownOrg.name}'s verified domain(s): ${Array.from(allowedDomains).join(", ")}.`,
      });
    }
  }

  // 5. Compensation arithmetic consistency
  if (effectiveCtc !== null && effectiveFixed !== null) {
    if (effectiveFixed > effectiveCtc || effectiveFixed + effectiveVar > effectiveCtc * 1.25) {
      const rule = RISK_RULES_CONFIG.COMPENSATION_INCONSISTENCY;
      results.push({
        ruleCode: rule.code,
        ruleName: rule.name,
        triggered: true,
        weight: rule.weight,
        severity: rule.severity,
        explanation:
          "Fixed + variable compensation figures appear inconsistent with the stated Annual CTC.",
      });
    }
  }

  // 6. Suspicious shortened URLs
  if (SHORTENED_URL_REGEX.test(input.rawText)) {
    const rule = RISK_RULES_CONFIG.SUSPICIOUS_URL_DETECTED;
    results.push({
      ruleCode: rule.code,
      ruleName: rule.name,
      triggered: true,
      weight: rule.weight,
      severity: rule.severity,
      explanation:
        "Document contains a shortened URL, which can obscure phishing or unverified portals.",
    });
  }

  // 7. Missing important fields (skip if cryptographically verified manifest)
  if (!isCryptographicallyVerified && (!effectiveCompany || !effectiveRecruiterEmail || !effectiveCtc)) {
    const rule = RISK_RULES_CONFIG.MISSING_IMPORTANT_FIELDS;
    results.push({
      ruleCode: rule.code,
      ruleName: rule.name,
      triggered: true,
      weight: rule.weight,
      severity: rule.severity,
      explanation:
        "One or more key fields (company name, recruiter email, or compensation) could not be verified from the document.",
    });
  }

  const rawScore = results.reduce((sum, r) => sum + (r.triggered ? r.weight : 0), 0);
  const riskScore = Math.min(100, rawScore);

  const riskLevel: RiskAssessmentOutput["riskLevel"] =
    riskScore <= 20
      ? "LOW"
      : riskScore <= 45
      ? "MODERATE"
      : riskScore <= 70
      ? "SUSPICIOUS"
      : "HIGH";

  // Determine VerificationStatus separately from riskScore
  let verificationStatus: VerificationStatus = "UNVERIFIED";
  if (input.extractionMethod === "INCOMPLETE") {
    verificationStatus = "ANALYSIS_INCOMPLETE";
  } else if (input.matchedAuthoritativeOffer) {
    const authStatus = input.matchedAuthoritativeOffer.status;
    if (authStatus === "REVOKED") {
      verificationStatus = "REVOKED";
    } else if (authStatus === "EXPIRED") {
      verificationStatus = "EXPIRED";
    } else if (documentIntegrityPass && signatureValid !== false) {
      verificationStatus = signatureValid ? "SIGNATURE_VERIFIED" : "VERIFIED_BY_ISSUER";
    } else {
      verificationStatus = "SUSPICIOUS";
    }
  } else if (
    input.duplicateCategory === "EXISTING_UPLOAD" ||
    input.duplicateCategory === "PROBABLE_DUPLICATE"
  ) {
    verificationStatus = "DUPLICATE_DETECTED";
  } else if (riskScore >= 46) {
    verificationStatus = "SUSPICIOUS";
  } else {
    verificationStatus = "UNVERIFIED";
  }

  const recommendedActions: string[] = [];
  if (verificationStatus === "SIGNATURE_VERIFIED" || verificationStatus === "VERIFIED_BY_ISSUER") {
    recommendedActions.push("Offer matches the issuer's cryptographic manifest. Safe to store in Compensation Vault.");
  } else {
    if (riskScore >= 46) {
      recommendedActions.push("Do not pay any deposits or share sensitive personal IDs.");
      recommendedActions.push("Submit a Fraud Report with this document as evidence if you suspect impersonation.");
    }
    if (!input.matchedAuthoritativeOffer) {
      recommendedActions.push("Request Issuer Verification or contact the company via their official careers domain.");
    }
  }

  const summaryExplanation =
    results.length === 0
      ? "No heuristic risk indicators triggered. Note: a low heuristic score does not guarantee authenticity unless verified by the issuer."
      : `${results.length} heuristic risk indicator(s) detected (Score: ${riskScore}/100). These are deterministic rule indicators, not statistical fraud probabilities.`;

  return {
    riskScore,
    riskLevel,
    verificationStatus,
    documentIntegrityPass,
    issuerAuthStatus,
    signatureValid,
    ruleResults: results,
    summaryExplanation,
    recommendedActions,
  };
}
