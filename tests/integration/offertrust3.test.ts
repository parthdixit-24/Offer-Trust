import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@/lib/db";
import {
  generatePkcePair,
  isGoogleOAuthConfigured,
} from "@/lib/google-oauth";
import {
  putEncryptedVaultObject,
  getDecryptedVaultObject,
  deleteVaultObject,
  validateVaultUpload,
} from "@/lib/vault-storage";
import {
  ensureDefaultVaultFolders,
  getOrInitStorageQuota,
  suggestDocumentCategory,
} from "@/services/vault-service";
import {
  generateBase32Secret,
  generateTotpCode,
  verifyTotpCode,
} from "@/lib/totp";
import { runRecruitmentScamScan } from "@/services/domain-scanner";

describe("OfferTrust 3.0 — Google OAuth, Vault, 2FA & Smart Ecosystem", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("generates valid PKCE S256 verifier/challenge pairs and respects OAuth env config", () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    expect(codeVerifier.length).toBeGreaterThanOrEqual(40);
    expect(codeChallenge).not.toBe(codeVerifier);
    expect(typeof isGoogleOAuthConfigured()).toBe("boolean");
  });

  it("encrypts and decrypts vault objects round-trip and blocks executable uploads", async () => {
    const samplePdf = Buffer.from("%PDF-1.7\nOfferTrust 3.0 Vault Test\n");
    const { detectedMime, sha256Hash } = validateVaultUpload(
      samplePdf,
      "offer-test.pdf",
      "application/pdf"
    );
    expect(detectedMime).toBe("application/pdf");
    expect(sha256Hash.length).toBe(64);

    const stored = await putEncryptedVaultObject(samplePdf, "offer-test.pdf");
    expect(stored.storageBackend).toBe("local");
    const decrypted = await getDecryptedVaultObject({
      storedKey: stored.storedKey,
      storageBackend: stored.storageBackend,
      ivBase64: stored.ivBase64,
      tagBase64: stored.tagBase64,
    });
    expect(decrypted.equals(samplePdf)).toBe(true);
    await deleteVaultObject(stored.storedKey, stored.storageBackend);

    // Reject Windows PE executable disguised as PDF
    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00]);
    expect(() =>
      validateVaultUpload(fakeExe, "malware.exe", "application/octet-stream")
    ).toThrow();
  });

  it("creates default candidate vault folders, tracks quota, and suggests categories", async () => {
    const candidate = await prisma.user.findUnique({
      where: { email: "candidate@example.test" },
    });
    expect(candidate).not.toBeNull();

    const folders = await ensureDefaultVaultFolders({
      scope: "CANDIDATE",
      ownerUserId: candidate!.id,
    });
    expect(folders.some((f) => f.name === "Offer Letters")).toBe(true);
    expect(folders.some((f) => f.name === "Trash")).toBe(true);

    const quota = await getOrInitStorageQuota({
      scope: "CANDIDATE",
      ownerUserId: candidate!.id,
    });
    expect(quota.maxBytes).toBeGreaterThanOrEqual(1_073_741_824);

    expect(suggestDocumentCategory("Aarav_Resume_2026.pdf")).toBe("Resume");
    expect(suggestDocumentCategory("Nov_2026_Payslip.pdf")).toBe("Salary Slip");
    expect(suggestDocumentCategory("Software_Offer_Letter.pdf")).toBe("Offer Letter");
  });

  it("supports company vault quotas above the 32-bit integer limit", async () => {
    const company = await prisma.organization.findFirst({
      where: { name: "Aether FinTech Pvt Ltd" },
    });
    expect(company).not.toBeNull();

    const quota = await getOrInitStorageQuota({
      scope: "COMPANY",
      organizationId: company!.id,
    });
    expect(quota.maxBytes).toBe(5_368_709_120);
    expect(() => JSON.stringify(quota)).not.toThrow();
  });

  it("generates and verifies RFC 6238 TOTP 6-digit codes", () => {
    const secret = generateBase32Secret();
    const code = generateTotpCode(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code)).toBe(true);
    expect(verifyTotpCode(secret, "000000")).toBe(false);
  });

  it("detects lookalike domains and payment demands in Scam Check without auto-flagging free email", async () => {
    const scam = await runRecruitmentScamScan({
      recruiterEmail: "hr@aetherfinteh.example.test",
      claimedOrg: "Aether FinTech Pvt Ltd",
      messageText: "Please pay a security deposit of INR 4500 via UPI before joining.",
    });
    expect(scam.riskLevel).toBe("HIGH");
    expect(scam.indicators.some((i) => i.code === "LOOKALIKE_DOMAIN")).toBe(true);
    expect(scam.indicators.some((i) => i.code === "PAYMENT_REQUEST")).toBe(true);

    const freeMail = await runRecruitmentScamScan({
      recruiterEmail: "recruiter@gmail.com",
      messageText: "We would like to schedule an interview.",
    });
    expect(freeMail.riskLevel).toBe("MODERATE");
    expect(freeMail.indicators.some((i) => i.code === "FREE_EMAIL_PROVIDER")).toBe(true);
  });
});
