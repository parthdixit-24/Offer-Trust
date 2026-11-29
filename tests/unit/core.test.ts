import { describe, it, expect } from "vitest";
import {
  sha256Buffer,
  encryptJson,
  decryptJson,
  signCanonicalPayload,
  verifyCanonicalSignature,
} from "@/lib/crypto";
import { detectFileSignature } from "@/lib/storage";
import {
  normalizeDocumentText,
  extractStructuredFields,
} from "@/services/document-parser";
import { computeTokenJaccardSimilarity } from "@/services/duplicate-detector";
import { evaluateOfferRisk } from "@/services/risk-engine";
import { calculateCompensationTotals } from "@/services/offer-generator";
import {
  computeConsentExpiry,
  filterCompensationFields,
} from "@/services/consent-enforcer";

describe("OfferTrust Core Security & Verification Engine", () => {
  it("calculates recurring CTC and first-year total accurately without floats", () => {
    const res = calculateCompensationTotals({
      annualFixed: 1500000,
      annualVariable: 200000,
      employerContributions: 96000,
      joiningBonus: 150000,
      retentionBonus: 50000,
      esopValue: 300000,
    });
    expect(res.annualRecurringCtc).toBe(1796000);
    expect(res.firstYearTotal).toBe(2296000);
  });

  it("encrypts and decrypts compensation payloads with AES-256-GCM", () => {
    const payload = { annualCtc: 1800000, fixedSalary: 1500000, currency: "INR" };
    const encrypted = encryptJson(payload);
    expect(encrypted).not.toContain("1800000");
    const decrypted = decryptJson<typeof payload>(encrypted);
    expect(decrypted).toEqual(payload);
  });

  it("signs canonical offer payloads with Ed25519 and rejects tampered payloads", () => {
    const canonical = JSON.stringify({ offerRef: "OT-2026-TEST01", annualCtc: 1500000 });
    const sig = signCanonicalPayload(canonical);
    expect(verifyCanonicalSignature(canonical, sig.signature, sig.publicKeyPem)).toBe(true);

    const tampered = JSON.stringify({ offerRef: "OT-2026-TEST01", annualCtc: 2500000 });
    expect(verifyCanonicalSignature(tampered, sig.signature, sig.publicKeyPem)).toBe(false);
  });

  it("validates actual file magic bytes and rejects invalid signatures", () => {
    expect(detectFileSignature(Buffer.from("%PDF-1.7\n..."))).toBe("application/pdf");
    expect(detectFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe("image/png");
    expect(detectFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectFileSignature(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });

  it("normalizes document text and computes token similarity", () => {
    const a = "Offer Reference: OT-2026-DEMO01\nAnnual CTC: INR 15,00,000";
    const b = "  offer reference:   OT-2026-DEMO01  annual ctc: inr 15,00,000 ";
    expect(normalizeDocumentText(a)).toBe(normalizeDocumentText(b));
    expect(computeTokenJaccardSimilarity(a, b)).toBe(1);
  });

  it("extracts structured fields without fabricating missing values", () => {
    const text = "Offer Reference: OT-2026-ABC123\nAnnual CTC: INR 12,00,000\nRecruiter: hr@aether.in";
    const { fields } = extractStructuredFields(text);
    expect(fields.offerRef).toBe("OT-2026-ABC123");
    expect(fields.annualCtc).toBe(1200000);
    expect(fields.recruiterEmail).toBe("hr@aether.in");
    expect(fields.joiningBonus).toBeNull();
  });

  it("triggers deterministic risk indicators for payment scams and never classifies unregistered employers as fraud", () => {
    const scam = evaluateOfferRisk({
      rawText: "Please pay a refundable security deposit of INR 4500 via UPI before joining. https://bit.ly/demo",
      fileSha256: sha256Buffer(Buffer.from("scam")),
      extractionMethod: "PDF_TEXT",
      fields: {
        candidateName: "Test",
        companyName: "Unknown Corp",
        jobTitle: "Analyst",
        offerRef: null,
        publicToken: null,
        issueDate: null,
        joiningDate: null,
        acceptanceDeadline: null,
        annualCtc: 1200000,
        fixedSalary: 1000000,
        variableCompensation: null,
        joiningBonus: null,
        currency: "INR",
        recruiterName: null,
        recruiterEmail: "scam@gmail.com",
        companyWebsite: null,
      },
      manualOverrides: {},
      duplicateCategory: "NONE",
      matchedAuthoritativeOffer: null,
      matchedOrgByDomainOrName: null,
    });
    expect(scam.riskScore).toBeGreaterThanOrEqual(45);
    expect(scam.ruleResults.some((r) => r.ruleCode === "PAYMENT_REQUEST_DETECTED")).toBe(true);
    expect(scam.ruleResults.some((r) => r.ruleCode === "SUSPICIOUS_URL_DETECTED")).toBe(true);
    expect(scam.verificationStatus).not.toBe("CONFIRMED_FRAUD");
  });

  it("enforces field-level consent filtering and expiration rules", () => {
    const filtered = filterCompensationFields(
      {
        annualCtc: 1796000,
        fixedSalary: 1500000,
        variableCompensation: 200000,
        joiningBonus: 150000,
        currency: "INR",
        verificationStatus: "VERIFIED_BY_ISSUER",
      },
      ["annualCtc", "verificationStatus"]
    );
    expect(filtered).toEqual({
      annualCtc: 1796000,
      verificationStatus: "VERIFIED_BY_ISSUER",
    });
    expect(filtered.fixedSalary).toBeUndefined();

    const oneTime = computeConsentExpiry("ONE_TIME");
    expect(oneTime.isOneTime).toBe(true);
    expect(oneTime.maxAccesses).toBe(1);
  });
});
