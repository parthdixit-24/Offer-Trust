import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import path from "path";
import fs from "fs";
import { signCanonicalPayload, sha256Buffer } from "@/lib/crypto";
import { getStorageRoot } from "@/lib/storage";

function formatPdfINR(amount: number): string {
  return `INR ${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(amount)}`;
}

export interface GenerateOfferPdfInput {
  offerRef: string;
  publicToken: string;
  versionNumber: number;
  organizationName: string;
  organizationDomain: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  department?: string | null;
  employmentType: string;
  workLocation: string;
  issueDate: Date;
  joiningDate?: Date | null;
  acceptanceDeadline?: Date | null;
  reportingManager?: string | null;
  currency: string;
  annualFixed: number;
  annualVariable: number;
  joiningBonus: number;
  retentionBonus: number;
  employerContributions: number;
  esopDetails?: string | null;
  esopValue: number;
  otherBenefits?: string | null;
}

export function calculateCompensationTotals(input: {
  annualFixed: number;
  annualVariable: number;
  employerContributions: number;
  joiningBonus: number;
  retentionBonus: number;
  esopValue: number;
}) {
  const annualRecurringCtc =
    input.annualFixed + input.annualVariable + input.employerContributions;
  const firstYearTotal =
    annualRecurringCtc +
    input.joiningBonus +
    input.retentionBonus +
    input.esopValue;
  return { annualRecurringCtc, firstYearTotal };
}

export async function generateSignedOfferPdf(input: GenerateOfferPdfInput) {
  const { annualRecurringCtc, firstYearTotal } = calculateCompensationTotals(input);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify/${input.publicToken}`;

  const canonicalPayload = JSON.stringify({
    offerRef: input.offerRef,
    publicToken: input.publicToken,
    versionNumber: input.versionNumber,
    organizationName: input.organizationName,
    organizationDomain: input.organizationDomain,
    candidateEmail: input.candidateEmail.toLowerCase(),
    jobTitle: input.jobTitle,
    issueDate: input.issueDate.toISOString().slice(0, 10),
    joiningDate: input.joiningDate ? input.joiningDate.toISOString().slice(0, 10) : null,
    currency: input.currency,
    annualFixed: input.annualFixed,
    annualVariable: input.annualVariable,
    employerContributions: input.employerContributions,
    joiningBonus: input.joiningBonus,
    annualRecurringCtc,
    firstYearTotal,
  });

  const signatureRecord = signCanonicalPayload(canonicalPayload);
  const qrPngDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 180,
    margin: 1,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
  const qrBytes = Buffer.from(qrPngDataUrl.split(",")[1], "base64");

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qrImage = await pdfDoc.embedPng(qrBytes);

  const navy = rgb(0.059, 0.09, 0.165); // #0F172A
  const blue = rgb(0.145, 0.388, 0.922); // #2563EB
  const slate = rgb(0.392, 0.455, 0.545); // #64748B
  const border = rgb(0.886, 0.91, 0.941);

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: 760,
    width: 595.28,
    height: 82,
    color: navy,
  });

  page.drawText(input.organizationName.toUpperCase(), {
    x: 42,
    y: 802,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText(`Official Employment Offer Letter  |  ${input.organizationDomain}`, {
    x: 42,
    y: 782,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.75, 0.83, 0.98),
  });

  page.drawText("OFFERTRUST VERIFIED", {
    x: 425,
    y: 796,
    size: 10,
    font: fontBold,
    color: rgb(0.2, 0.83, 0.6),
  });

  // Reference & Dates
  let y = 730;
  page.drawText(`Offer Reference: ${input.offerRef} (v${input.versionNumber})`, {
    x: 42,
    y,
    size: 10.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Issue Date: ${input.issueDate.toISOString().slice(0, 10)}`, {
    x: 400,
    y,
    size: 10,
    font: fontRegular,
    color: slate,
  });

  y -= 28;
  page.drawText(`Dear ${input.candidateName},`, {
    x: 42,
    y,
    size: 12,
    font: fontBold,
    color: navy,
  });

  y -= 20;
  page.drawText(
    `We are pleased to offer you the position of ${input.jobTitle} at ${input.organizationName}.`,
    {
      x: 42,
      y,
      size: 10.5,
      font: fontRegular,
      color: navy,
    }
  );

  // Employment Details Box
  y -= 35;
  page.drawRectangle({
    x: 42,
    y: y - 92,
    width: 510,
    height: 105,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText("EMPLOYMENT DETAILS", {
    x: 54,
    y: y - 4,
    size: 9,
    font: fontBold,
    color: blue,
  });

  const detailsLeft = [
    `Role: ${input.jobTitle}`,
    `Department: ${input.department || "Engineering / Operations"}`,
    `Employment Type: ${input.employmentType}`,
    `Work Location: ${input.workLocation}`,
  ];
  const detailsRight = [
    `Candidate Email: ${input.candidateEmail}`,
    `Joining Date: ${input.joiningDate ? input.joiningDate.toISOString().slice(0, 10) : "TBD"}`,
    `Accept By: ${input.acceptanceDeadline ? input.acceptanceDeadline.toISOString().slice(0, 10) : "7 Days"}`,
    `Reporting To: ${input.reportingManager || "Hiring Manager"}`,
  ];

  detailsLeft.forEach((line, idx) => {
    page.drawText(line, {
      x: 54,
      y: y - 24 - idx * 17,
      size: 9.5,
      font: fontRegular,
      color: navy,
    });
  });
  detailsRight.forEach((line, idx) => {
    page.drawText(line, {
      x: 300,
      y: y - 24 - idx * 17,
      size: 9.5,
      font: fontRegular,
      color: navy,
    });
  });

  // Compensation Breakdown
  y -= 125;
  page.drawText("COMPENSATION STRUCTURE (INR)", {
    x: 42,
    y,
    size: 10,
    font: fontBold,
    color: blue,
  });

  const compRows = [
    ["Annual Fixed Compensation", formatPdfINR(input.annualFixed)],
    ["Annual Variable Compensation", formatPdfINR(input.annualVariable)],
    ["Employer Contributions (PF/Gratuity)", formatPdfINR(input.employerContributions)],
    ["Annual Recurring CTC", formatPdfINR(annualRecurringCtc)],
    ["One-Time Joining Bonus", formatPdfINR(input.joiningBonus)],
    ["Retention Bonus", formatPdfINR(input.retentionBonus)],
    ["First-Year Total Compensation", formatPdfINR(firstYearTotal)],
  ];

  y -= 18;
  compRows.forEach(([label, val], idx) => {
    const isTotal = idx === 3 || idx === 6;
    page.drawText(label, {
      x: 48,
      y: y - idx * 20,
      size: 9.5,
      font: isTotal ? fontBold : fontRegular,
      color: navy,
    });
    page.drawText(val, {
      x: 420,
      y: y - idx * 20,
      size: 9.5,
      font: isTotal ? fontBold : fontRegular,
      color: navy,
    });
  });

  if (input.esopDetails) {
    page.drawText(`Equity / ESOPs: ${input.esopDetails}`, {
      x: 48,
      y: y - compRows.length * 20 - 8,
      size: 9,
      font: fontRegular,
      color: slate,
    });
  }

  // Cryptographic Verification Footer + QR
  page.drawRectangle({
    x: 42,
    y: 62,
    width: 510,
    height: 118,
    color: rgb(0.973, 0.98, 0.988),
    borderColor: border,
    borderWidth: 1,
  });

  page.drawImage(qrImage, {
    x: 54,
    y: 74,
    width: 92,
    height: 92,
  });

  page.drawText("CRYPTOGRAPHIC VERIFICATION MANIFEST", {
    x: 162,
    y: 156,
    size: 9,
    font: fontBold,
    color: blue,
  });
  page.drawText(`Verification Token: ${input.publicToken}`, {
    x: 162,
    y: 138,
    size: 8.5,
    font: fontRegular,
    color: navy,
  });
  page.drawText(`Verify URL: ${verifyUrl}`, {
    x: 162,
    y: 122,
    size: 8,
    font: fontRegular,
    color: slate,
  });
  page.drawText(`Signing Key ID: ${signatureRecord.keyId} (Ed25519)`, {
    x: 162,
    y: 106,
    size: 8,
    font: fontRegular,
    color: slate,
  });
  page.drawText(`Payload Hash: ${signatureRecord.payloadHash.slice(0, 44)}...`, {
    x: 162,
    y: 90,
    size: 7.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(
    "Note: Platform cryptographic signature is for OfferTrust verification, not a government DSC.",
    {
      x: 162,
      y: 74,
      size: 7,
      font: fontRegular,
      color: slate,
    }
  );

  const pdfBytes = await pdfDoc.save();
  const pdfBuffer = Buffer.from(pdfBytes);
  const pdfSha256 = sha256Buffer(pdfBuffer);

  const root = getStorageRoot("generated");
  const filename = `${input.offerRef}-v${input.versionNumber}.pdf`;
  const pdfStoragePath = path.join(root, filename);
  fs.writeFileSync(pdfStoragePath, pdfBuffer, { mode: 0o600 });

  return {
    pdfBuffer,
    pdfSha256,
    pdfStoragePath,
    canonicalPayload,
    annualRecurringCtc,
    firstYearTotal,
    signatureRecord,
    qrPngDataUrl,
  };
}
