import "dotenv/config";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "../lib/db";
import { encryptJson, generateSecureToken, sha256String } from "../lib/crypto";
import { generateSignedOfferPdf } from "../services/offer-generator";
import { recordAuditEvent } from "../lib/audit";

async function createSimpleDemoPdf(
  filename: string,
  title: string,
  lines: string[]
) {
  const dir = path.join(process.cwd(), "public", "demo-offers");
  fs.mkdirSync(dir, { recursive: true });
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  page.drawText("FICTIONAL SYNTHETIC DEMO DOCUMENT — OFFERTRUST", {
    x: 42,
    y: 800,
    size: 10,
    font: fontBold,
    color: rgb(0.145, 0.388, 0.922),
  });
  page.drawText(title, {
    x: 42,
    y: 772,
    size: 16,
    font: fontBold,
    color: rgb(0.059, 0.09, 0.165),
  });

  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: 42,
      y: 730 - idx * 22,
      size: 10.5,
      font,
      color: rgb(0.059, 0.09, 0.165),
    });
  });

  const bytes = await doc.save();
  fs.writeFileSync(path.join(dir, filename), Buffer.from(bytes));
}

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("The demo seed clears existing records and cannot run in production.");
  }

  console.log("Seeding OfferTrust synthetic demonstration database...");

  // Clear existing data in dependency-safe order
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.appeal.deleteMany();
  await prisma.registryEntry.deleteMany();
  await prisma.investigationDecision.deleteMany();
  await prisma.investigationNote.deleteMany();
  await prisma.fraudEvidence.deleteMany();
  await prisma.fraudCase.deleteMany();
  await prisma.fraudReport.deleteMany();
  await prisma.consentAccessLog.deleteMany();
  await prisma.consentField.deleteMany();
  await prisma.consentGrant.deleteMany();
  await prisma.consentRequest.deleteMany();
  await prisma.compensationRecord.deleteMany();
  await prisma.verificationRuleResult.deleteMany();
  await prisma.verificationResult.deleteMany();
  await prisma.duplicateMatch.deleteMany();
  await prisma.documentAnalysis.deleteMany();
  await prisma.offerDocument.deleteMany();
  await prisma.digitalSignatureRecord.deleteMany();
  await prisma.offerVersion.deleteMany();
  await prisma.verificationRequest.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.organizationVerificationRequest.deleteMany();
  await prisma.organizationInvitation.deleteMany();
  await prisma.organizationMembership.deleteMany();
  await prisma.organizationDomain.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  const demoPwHash = await bcrypt.hash("Demo@OfferTrust2026!", 10);
  const adminPwHash = await bcrypt.hash(
    process.env.SEED_ADMIN_PASSWORD || "Admin@OfferTrust2026!",
    10
  );

  // 1. Users
  const candidate = await prisma.user.create({
    data: {
      email: "candidate@example.test",
      passwordHash: demoPwHash,
      role: "CANDIDATE",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: "Aarav Sharma",
          phone: "+91 98000 00001",
          professionalStatus: "Software Engineer",
          acceptedTermsAt: new Date(),
        },
      },
      preferences: { create: {} },
    },
  });

  const candidate2 = await prisma.user.create({
    data: {
      email: "candidate2@example.test",
      passwordHash: demoPwHash,
      role: "CANDIDATE",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: "Priya Nair",
          professionalStatus: "Final Year Student",
          acceptedTermsAt: new Date(),
        },
      },
      preferences: { create: {} },
    },
  });

  const hrUser = await prisma.user.create({
    data: {
      email: "hr@example.test",
      passwordHash: demoPwHash,
      role: "HR",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: "Meera Krishnan",
          designation: "Lead Technical Recruiter",
          acceptedTermsAt: new Date(),
        },
      },
      preferences: { create: {} },
    },
  });

  const companyAdmin = await prisma.user.create({
    data: {
      email: "company@example.test",
      passwordHash: demoPwHash,
      role: "COMPANY_ADMIN",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: "Rohan Deshmukh",
          designation: "VP People Operations",
          acceptedTermsAt: new Date(),
        },
      },
      preferences: { create: {} },
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      email: process.env.SEED_ADMIN_EMAIL || "admin@example.test",
      passwordHash: adminPwHash,
      role: "PLATFORM_ADMIN",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: "OfferTrust Governance Admin",
          designation: "Trust & Safety Lead",
          acceptedTermsAt: new Date(),
        },
      },
      preferences: { create: {} },
    },
  });

  // 2. Three Fictional Organizations
  const org1 = await prisma.organization.create({
    data: {
      name: "Aether FinTech Pvt Ltd",
      slug: "aether-fintech",
      website: "https://aetherfintech.example.test",
      primaryDomain: "aetherfintech.example.test",
      industry: "Financial Technology",
      companySize: "201-1000",
      registrationNumber: "U72900KA2022PTC000001",
      representativeName: "Rohan Deshmukh",
      representativeEmail: "company@example.test",
      verificationStatus: "VERIFIED",
      verifiedAt: new Date(),
      verifiedByAdminId: adminUser.id,
      domains: {
        create: {
          domain: "aetherfintech.example.test",
          isPrimary: true,
          verified: true,
        },
      },
      memberships: {
        create: [
          {
            userId: companyAdmin.id,
            roleInOrg: "COMPANY_ADMIN",
            designation: "VP People Operations",
            status: "APPROVED",
            canVerifyDocs: true,
            approvedAt: new Date(),
          },
          {
            userId: hrUser.id,
            roleInOrg: "HR",
            designation: "Lead Technical Recruiter",
            status: "APPROVED",
            canIssueOffers: true,
            canVerifyDocs: true,
            canReqConsent: true,
            approvedAt: new Date(),
          },
        ],
      },
    },
  });

  await prisma.organization.create({
    data: {
      name: "Kaveri Cloud Systems Pvt Ltd",
      slug: "kaveri-cloud",
      website: "https://kavericloud.example.test",
      primaryDomain: "kavericloud.example.test",
      industry: "Cloud Infrastructure",
      companySize: "51-200",
      representativeName: "Ananya Iyer",
      representativeEmail: "ananya@kavericloud.example.test",
      verificationStatus: "VERIFIED",
      verifiedAt: new Date(),
      verifiedByAdminId: adminUser.id,
      domains: {
        create: {
          domain: "kavericloud.example.test",
          isPrimary: true,
          verified: true,
        },
      },
    },
  });

  await prisma.organization.create({
    data: {
      name: "Nakshatra Robotics India",
      slug: "nakshatra-robotics",
      website: "https://nakshatrarobotics.example.test",
      primaryDomain: "nakshatrarobotics.example.test",
      industry: "Robotics & Automation",
      companySize: "1-50",
      representativeName: "Vikram Patel",
      representativeEmail: "vikram@nakshatrarobotics.example.test",
      verificationStatus: "PENDING",
      domains: {
        create: {
          domain: "nakshatrarobotics.example.test",
          isPrimary: true,
          verified: false,
        },
      },
    },
  });

  // 3. Digitally Signed Authentic Offer (OT-2026-DEMO01)
  const publicToken = generateSecureToken(24);
  const pdfOut = await generateSignedOfferPdf({
    offerRef: "OT-2026-DEMO01",
    publicToken,
    versionNumber: 1,
    organizationName: org1.name,
    organizationDomain: org1.primaryDomain,
    candidateName: "Aarav Sharma",
    candidateEmail: "candidate@example.test",
    jobTitle: "Software Development Engineer II",
    department: "Payments Platform",
    employmentType: "Full-Time",
    workLocation: "Bengaluru, India",
    issueDate: new Date("2026-11-15"),
    joiningDate: new Date("2027-01-05"),
    acceptanceDeadline: new Date("2026-12-05"),
    reportingManager: "Siddharth Rao",
    currency: "INR",
    annualFixed: 1500000,
    annualVariable: 200000,
    joiningBonus: 150000,
    retentionBonus: 0,
    employerContributions: 96000,
    esopDetails: "1,500 ESOPs (4-year vesting)",
    esopValue: 300000,
  });

  const offer1 = await prisma.offer.create({
    data: {
      offerRef: "OT-2026-DEMO01",
      publicToken,
      claimTokenHash: sha256String("DEMO-CLAIM-01"),
      organizationId: org1.id,
      claimedCompanyName: org1.name,
      candidateId: candidate.id,
      candidateName: "Aarav Sharma",
      candidateEmail: "candidate@example.test",
      issuedByUserId: hrUser.id,
      status: "ISSUED",
      currentVersion: 1,
      isPlatformIssued: true,
      claimedAt: new Date(),
      versions: {
        create: {
          versionNumber: 1,
          jobTitle: "Software Development Engineer II",
          department: "Payments Platform",
          employmentType: "Full-Time",
          workLocation: "Bengaluru, India",
          issueDate: new Date("2026-11-15"),
          joiningDate: new Date("2027-01-05"),
          currency: "INR",
          annualFixed: 1500000,
          annualVariable: 200000,
          joiningBonus: 150000,
          employerContributions: 96000,
          esopDetails: "1,500 ESOPs (4-year vesting)",
          esopValue: 300000,
          annualRecurringCtc: pdfOut.annualRecurringCtc,
          firstYearTotal: pdfOut.firstYearTotal,
          canonicalPayloadJson: pdfOut.canonicalPayload,
          pdfSha256: pdfOut.pdfSha256,
          pdfStoragePath: pdfOut.pdfStoragePath,
        },
      },
      digitalSignatures: {
        create: {
          versionNumber: 1,
          keyId: pdfOut.signatureRecord.keyId,
          payloadHash: pdfOut.signatureRecord.payloadHash,
          signature: pdfOut.signatureRecord.signature,
          publicKeyPem: pdfOut.signatureRecord.publicKeyPem,
        },
      },
    },
  });

  // Save public synthetic demo PDFs for download/testing
  const demoDir = path.join(process.cwd(), "public", "demo-offers");
  fs.mkdirSync(demoDir, { recursive: true });
  fs.writeFileSync(path.join(demoDir, "01-authentic-offer.pdf"), pdfOut.pdfBuffer);
  fs.writeFileSync(path.join(demoDir, "02-exact-duplicate-offer.pdf"), pdfOut.pdfBuffer);

  // Legitimate Offer Revision (v2 of OT-2026-DEMO01 with updated Annual Fixed)
  const pdfRevOut = await generateSignedOfferPdf({
    offerRef: "OT-2026-DEMO01",
    publicToken,
    versionNumber: 2,
    organizationName: org1.name,
    organizationDomain: org1.primaryDomain,
    candidateName: "Aarav Sharma",
    candidateEmail: "candidate@example.test",
    jobTitle: "Software Development Engineer II",
    department: "Payments Platform",
    employmentType: "Full-Time",
    workLocation: "Bengaluru, India",
    issueDate: new Date("2026-11-20"),
    joiningDate: new Date("2027-01-05"),
    acceptanceDeadline: new Date("2026-12-10"),
    reportingManager: "Siddharth Rao",
    currency: "INR",
    annualFixed: 1650000,
    annualVariable: 200000,
    joiningBonus: 150000,
    retentionBonus: 0,
    employerContributions: 96000,
    esopDetails: "1,500 ESOPs (4-year vesting)",
    esopValue: 300000,
  });

  await prisma.offer.update({
    where: { id: offer1.id },
    data: {
      currentVersion: 2,
      versions: {
        create: {
          versionNumber: 2,
          jobTitle: "Software Development Engineer II",
          department: "Payments Platform",
          employmentType: "Full-Time",
          workLocation: "Bengaluru, India",
          issueDate: new Date("2026-11-20"),
          joiningDate: new Date("2027-01-05"),
          currency: "INR",
          annualFixed: 1650000,
          annualVariable: 200000,
          joiningBonus: 150000,
          employerContributions: 96000,
          esopDetails: "1,500 ESOPs (4-year vesting)",
          esopValue: 300000,
          annualRecurringCtc: pdfRevOut.annualRecurringCtc,
          firstYearTotal: pdfRevOut.firstYearTotal,
          canonicalPayloadJson: pdfRevOut.canonicalPayload,
          pdfSha256: pdfRevOut.pdfSha256,
          pdfStoragePath: pdfRevOut.pdfStoragePath,
        },
      },
      digitalSignatures: {
        create: {
          versionNumber: 2,
          keyId: pdfRevOut.signatureRecord.keyId,
          payloadHash: pdfRevOut.signatureRecord.payloadHash,
          signature: pdfRevOut.signatureRecord.signature,
          publicKeyPem: pdfRevOut.signatureRecord.publicKeyPem,
        },
      },
    },
  });
  fs.writeFileSync(path.join(demoDir, "06-legitimate-revision-offer.pdf"), pdfRevOut.pdfBuffer);

  await createSimpleDemoPdf("03-tampered-compensation-offer.pdf", "Offer Letter (Altered Sample)", [
    "Offer Reference: OT-2026-DEMO01",
    "Company: Aether FinTech Pvt Ltd",
    "Candidate Name: Aarav Sharma",
    "Job Title: Software Development Engineer II",
    "Annual Recurring CTC: INR 28,50,000",
    "Annual Fixed Compensation: INR 24,00,000",
    "Recruiter Email: hr@aetherfintech.example.test",
    "Issue Date: 2026-11-15",
  ]);

  await createSimpleDemoPdf("04-suspicious-payment-scam-offer.pdf", "Urgent Offer Confirmation", [
    "Company: Aether FinTech Careers",
    "Candidate Name: Priya Nair",
    "Job Title: Remote Data Analyst",
    "Annual CTC: INR 14,00,000",
    "Recruiter Email: hiring.aether@gmail.com",
    "Note: Please pay a refundable security deposit of INR 4,500 via UPI before joining.",
    "Onboarding portal: https://bit.ly/fake-onboarding-demo",
  ]);

  await createSimpleDemoPdf("05-unregistered-employer-offer.pdf", "Employment Offer", [
    "Company: Horizon BioLabs Pvt Ltd",
    "Candidate Name: Aarav Sharma",
    "Job Title: Junior Systems Analyst",
    "Annual CTC: INR 8,50,000",
    "Annual Fixed: INR 7,50,000",
    "Recruiter Email: talent@horizonbiolabs.example.test",
    "Issue Date: 2026-11-18",
  ]);

  // 4. Encrypted Compensation Vault Records
  const comp1 = await prisma.compensationRecord.create({
    data: {
      candidateId: candidate.id,
      offerId: offer1.id,
      companyName: org1.name,
      jobTitle: "Software Development Engineer II",
      currency: "INR",
      isIssuerVerified: true,
      verifiedAt: new Date(),
      encryptedPayload: encryptJson({
        annualCtc: pdfOut.annualRecurringCtc,
        fixedSalary: 1500000,
        variableCompensation: 200000,
        joiningBonus: 150000,
        currency: "INR",
        verificationStatus: "VERIFIED_BY_ISSUER",
        verifiedAt: new Date().toISOString(),
      }),
    },
  });

  await prisma.compensationRecord.create({
    data: {
      candidateId: candidate.id,
      companyName: "Previous Tech Corp",
      jobTitle: "Software Engineer I",
      currency: "INR",
      isIssuerVerified: false,
      encryptedPayload: encryptJson({
        annualCtc: 1050000,
        fixedSalary: 950000,
        variableCompensation: 100000,
        joiningBonus: 0,
        currency: "INR",
        verificationStatus: "SELF_DECLARED_UNVERIFIED",
      }),
    },
  });

  // 5. Consent Requests (1 Pending, 1 Expired)
  await prisma.consentRequest.create({
    data: {
      candidateId: candidate.id,
      compensationRecordId: comp1.id,
      requesterUserId: hrUser.id,
      organizationId: org1.id,
      purpose: "Pre-joining compensation verification for payroll onboarding",
      requestedFieldsJson: JSON.stringify([
        "annualCtc",
        "fixedSalary",
        "joiningBonus",
        "verificationStatus",
      ]),
      requestedDuration: "7_DAYS",
      status: "PENDING",
    },
  });

  // 6. Fraud Report, Confirmed Fraud Case, Registry Entry, and Appeal
  const fraudReport = await prisma.fraudReport.create({
    data: {
      caseNumber: "FC-2026-DEMO01",
      reporterUserId: candidate2.id,
      title: "Fake Aether FinTech offer demanding INR 4,500 laptop security deposit",
      category: "RECRUITMENT_PAYMENT_SCAM",
      description:
        "Received an unsolicited offer letter from a lookalike domain asking for a refundable security deposit via UPI prior to onboarding.",
      suspectedOrgName: "Aether FinTech (Impersonated)",
      suspectedDomain: "careers-aetherfintech-scam.example.test",
      incidentDate: new Date("2026-11-10"),
      fraudCase: {
        create: {
          status: "CONFIRMED_FRAUD",
          assignedAdminId: adminUser.id,
          severity: "HIGH",
          decisions: {
            create: {
              decidedById: adminUser.id,
              outcome: "CONFIRMED_FRAUD",
              justification:
                "Verified domain impersonation and advance-fee payment demand confirmed via submitted offer evidence.",
            },
          },
        },
      },
    },
    include: { fraudCase: true },
  });

  const regEntry = await prisma.registryEntry.create({
    data: {
      entryCode: "OTR-2026-DEMO01",
      fraudCaseId: fraudReport.fraudCase!.id,
      entityType: "DOMAIN",
      identifierValue: "careers-aetherfintech-scam.example.test",
      scamType: "Recruitment Payment Scam & Domain Impersonation",
      severity: "HIGH",
      status: "CONFIRMED_FRAUD",
      publicSummary:
        "Confirmed lookalike recruitment domain impersonating Aether FinTech and requesting advance security deposits.",
      justification:
        "Evidence-backed case FC-2026-DEMO01 confirmed unauthorized domain usage and payment demand.",
      decidedById: adminUser.id,
      isPublic: true,
    },
  });

  await prisma.appeal.create({
    data: {
      registryEntryId: regEntry.id,
      submittedById: candidate2.id,
      reason: "Sample demonstration appeal for registry correction workflow.",
      status: "SUBMITTED",
    },
  });

  // 7. Notifications & Audit Trail
  await prisma.notification.createMany({
    data: [
      {
        userId: candidate.id,
        type: "NEW_ISSUED_OFFER",
        title: "Digitally signed offer OT-2026-DEMO01",
        message: "Aether FinTech Pvt Ltd issued a signed offer to your account.",
        linkUrl: "/dashboard/candidate",
      },
      {
        userId: candidate.id,
        type: "CONSENT_REQUEST",
        title: "New compensation consent request",
        message: "Aether FinTech Pvt Ltd requested access to selected compensation fields.",
        linkUrl: "/dashboard/candidate/consent",
      },
    ],
  });

  await recordAuditEvent({
    actorId: adminUser.id,
    actorRole: "PLATFORM_ADMIN",
    action: "DEMO_SEED_INITIALIZED",
    resourceType: "System",
    resourceId: "seed-v1",
    metadata: { offerRef: "OT-2026-DEMO01", registryCode: "OTR-2026-DEMO01" },
  });

  console.log("Seed completed successfully!");
  console.log("Demo Offer Ref:", offer1.offerRef, "| Public Token:", offer1.publicToken);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
