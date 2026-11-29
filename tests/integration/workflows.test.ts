import { describe, it, expect, afterAll } from "vitest";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { sha256Buffer } from "@/lib/crypto";
import { verifyAuditChain } from "@/lib/audit";
import { parseOfferDocument } from "@/services/document-parser";
import { evaluateOfferRisk } from "@/services/risk-engine";
import { accessAuthorizedCompensation } from "@/services/consent-enforcer";

describe("OfferTrust End-to-End Integration & Security Workflows", () => {
  const createdIds: string[] = [];

  afterAll(async () => {
    for (const id of createdIds) {
      await prisma.consentRequest.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it("verifies all 6 synthetic demo PDFs through the actual parsing and risk engine", async () => {
    const demoDir = path.join(process.cwd(), "public", "demo-offers");
    const offer1 = await prisma.offer.findUnique({
      where: { offerRef: "OT-2026-DEMO01" },
      include: {
        organization: { include: { domains: true } },
        versions: true,
        digitalSignatures: true,
      },
    });
    expect(offer1).not.toBeNull();

    // 01: Authentic v1 PDF
    const buf1 = fs.readFileSync(path.join(demoDir, "01-authentic-offer.pdf"));
    const parsed1 = await parseOfferDocument(buf1, "application/pdf");
    expect(parsed1.fields.offerRef).toBe("OT-2026-DEMO01");
    const risk1 = evaluateOfferRisk({
      rawText: parsed1.rawText,
      fileSha256: sha256Buffer(buf1),
      extractionMethod: parsed1.extractionMethod,
      fields: parsed1.fields,
      manualOverrides: {},
      duplicateCategory: "NONE",
      matchedAuthoritativeOffer: offer1,
      matchedOrgByDomainOrName: null,
    });
    expect(risk1.verificationStatus).toBe("SIGNATURE_VERIFIED");
    expect(risk1.documentIntegrityPass).toBe(true);
    expect(risk1.signatureValid).toBe(true);
    expect(risk1.riskScore).toBe(0);

    // 02: Exact duplicate matches SHA-256 of 01
    const buf2 = fs.readFileSync(path.join(demoDir, "02-exact-duplicate-offer.pdf"));
    expect(sha256Buffer(buf2)).toBe(sha256Buffer(buf1));

    // 03: Tampered compensation PDF
    const buf3 = fs.readFileSync(path.join(demoDir, "03-tampered-compensation-offer.pdf"));
    const parsed3 = await parseOfferDocument(buf3, "application/pdf");
    const risk3 = evaluateOfferRisk({
      rawText: parsed3.rawText,
      fileSha256: sha256Buffer(buf3),
      extractionMethod: parsed3.extractionMethod,
      fields: parsed3.fields,
      manualOverrides: {},
      duplicateCategory: "CONFLICTING_OFFER_RECORD",
      matchedAuthoritativeOffer: offer1,
      matchedOrgByDomainOrName: null,
    });
    expect(risk3.documentIntegrityPass).toBe(false);
    expect(risk3.verificationStatus).toBe("SUSPICIOUS");
    expect(risk3.riskScore).toBeGreaterThanOrEqual(70);

    // 04: Suspicious payment scam PDF
    const buf4 = fs.readFileSync(path.join(demoDir, "04-suspicious-payment-scam-offer.pdf"));
    const parsed4 = await parseOfferDocument(buf4, "application/pdf");
    const risk4 = evaluateOfferRisk({
      rawText: parsed4.rawText,
      fileSha256: sha256Buffer(buf4),
      extractionMethod: parsed4.extractionMethod,
      fields: parsed4.fields,
      manualOverrides: {},
      duplicateCategory: "NONE",
      matchedAuthoritativeOffer: null,
      matchedOrgByDomainOrName: null,
    });
    expect(risk4.verificationStatus).toBe("SUSPICIOUS");
    expect(risk4.ruleResults.some((r) => r.ruleCode === "PAYMENT_REQUEST_DETECTED")).toBe(true);
    expect(risk4.ruleResults.some((r) => r.ruleCode === "SUSPICIOUS_URL_DETECTED")).toBe(true);

    // 05: Unregistered employer PDF (must NOT be classified as fraud)
    const buf5 = fs.readFileSync(path.join(demoDir, "05-unregistered-employer-offer.pdf"));
    const parsed5 = await parseOfferDocument(buf5, "application/pdf");
    const risk5 = evaluateOfferRisk({
      rawText: parsed5.rawText,
      fileSha256: sha256Buffer(buf5),
      extractionMethod: parsed5.extractionMethod,
      fields: parsed5.fields,
      manualOverrides: {},
      duplicateCategory: "NONE",
      matchedAuthoritativeOffer: null,
      matchedOrgByDomainOrName: null,
    });
    expect(risk5.verificationStatus).toBe("UNVERIFIED");
    expect(risk5.verificationStatus).not.toBe("CONFIRMED_FRAUD");

    // 06: Legitimate revision (v2 of OT-2026-DEMO01)
    const buf6 = fs.readFileSync(path.join(demoDir, "06-legitimate-revision-offer.pdf"));
    const parsed6 = await parseOfferDocument(buf6, "application/pdf");
    const risk6 = evaluateOfferRisk({
      rawText: parsed6.rawText,
      fileSha256: sha256Buffer(buf6),
      extractionMethod: parsed6.extractionMethod,
      fields: parsed6.fields,
      manualOverrides: {},
      duplicateCategory: "LEGITIMATE_REVISION",
      matchedAuthoritativeOffer: offer1,
      matchedOrgByDomainOrName: null,
    });
    expect(risk6.verificationStatus).toBe("SIGNATURE_VERIFIED");
    expect(risk6.documentIntegrityPass).toBe(true);
  });

  it("enforces atomic one-time, expired, revoked, and cross-org consent boundaries", async () => {
    const candidate = await prisma.user.findUnique({
      where: { email: "candidate@example.test" },
      include: { compensationRecords: true },
    });
    const hr = await prisma.user.findUnique({
      where: { email: "hr@example.test" },
      include: { memberships: true },
    });
    expect(candidate).not.toBeNull();
    expect(hr).not.toBeNull();
    const orgId = hr!.memberships[0].organizationId;
    const compId = candidate!.compensationRecords[0].id;

    // 1. Concurrent one-time access test (exactly 1 succeeds, 1 fails)
    const oneTimeReq = await prisma.consentRequest.create({
      data: {
        candidateId: candidate!.id,
        compensationRecordId: compId,
        requesterUserId: hr!.id,
        organizationId: orgId,
        purpose: "Concurrent one-time test",
        requestedFieldsJson: JSON.stringify(["annualCtc"]),
        requestedDuration: "ONE_TIME",
        status: "APPROVED",
        grant: {
          create: {
            isOneTime: true,
            maxAccesses: 1,
            expiresAt: new Date(Date.now() + 3600 * 1000),
            fields: {
              create: [{ fieldName: "annualCtc", approved: true }],
            },
          },
        },
      },
    });
    createdIds.push(oneTimeReq.id);

    const [r1, r2] = await Promise.all([
      accessAuthorizedCompensation({
        consentRequestId: oneTimeReq.id,
        accessorUserId: hr!.id,
        accessorOrganizationId: orgId,
      }),
      accessAuthorizedCompensation({
        consentRequestId: oneTimeReq.id,
        accessorUserId: hr!.id,
        accessorOrganizationId: orgId,
      }),
    ]);
    const successes = [r1, r2].filter((r) => r.ok);
    const failures = [r1, r2].filter((r) => !r.ok);
    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    // 2. Cross-organization access attempt fails
    const crossOrg = await accessAuthorizedCompensation({
      consentRequestId: oneTimeReq.id,
      accessorUserId: hr!.id,
      accessorOrganizationId: "wrong-org-id",
    });
    expect(crossOrg.ok).toBe(false);

    // 3. Expired consent fails
    const expiredReq = await prisma.consentRequest.create({
      data: {
        candidateId: candidate!.id,
        compensationRecordId: compId,
        requesterUserId: hr!.id,
        organizationId: orgId,
        purpose: "Expired test",
        requestedFieldsJson: JSON.stringify(["annualCtc"]),
        requestedDuration: "24_HOURS",
        status: "APPROVED",
        grant: {
          create: {
            isOneTime: false,
            expiresAt: new Date(Date.now() - 60 * 1000),
            fields: {
              create: [{ fieldName: "annualCtc", approved: true }],
            },
          },
        },
      },
    });
    createdIds.push(expiredReq.id);

    const expiredRes = await accessAuthorizedCompensation({
      consentRequestId: expiredReq.id,
      accessorUserId: hr!.id,
      accessorOrganizationId: orgId,
    });
    expect(expiredRes.ok).toBe(false);

    // 4. Revoked consent fails immediately
    const revokedReq = await prisma.consentRequest.create({
      data: {
        candidateId: candidate!.id,
        compensationRecordId: compId,
        requesterUserId: hr!.id,
        organizationId: orgId,
        purpose: "Revoked test",
        requestedFieldsJson: JSON.stringify(["annualCtc"]),
        requestedDuration: "7_DAYS",
        status: "REVOKED",
        grant: {
          create: {
            isOneTime: false,
            expiresAt: new Date(Date.now() + 3600 * 1000),
            revokedAt: new Date(),
            fields: {
              create: [{ fieldName: "annualCtc", approved: true }],
            },
          },
        },
      },
    });
    createdIds.push(revokedReq.id);

    const revokedRes = await accessAuthorizedCompensation({
      consentRequestId: revokedReq.id,
      accessorUserId: hr!.id,
      accessorOrganizationId: orgId,
    });
    expect(revokedRes.ok).toBe(false);
  });

  it("verifies the SHA-256 audit hash chain integrity on the database", async () => {
    const chain = await verifyAuditChain();
    expect(chain.valid).toBe(true);
    expect(chain.totalEvents).toBeGreaterThanOrEqual(1);
  });
});
