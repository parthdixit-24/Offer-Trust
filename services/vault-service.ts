import { prisma } from "@/lib/db";

export const CANDIDATE_DEFAULT_FOLDERS = [
  "Offer Letters",
  "Compensation Documents",
  "Salary Slips",
  "Resume and CV",
  "Employment Records",
  "Experience Certificates",
  "Internship Certificates",
  "Educational Certificates",
  "Professional Certifications",
  "Shared Documents",
  "Other Documents",
  "Trash",
];

export const HR_DEFAULT_FOLDERS = [
  "Issued Offer Letters",
  "Authorized Candidate Documents",
  "Offer Templates",
  "Recruitment Documents",
  "Verification Reports",
  "Consent-Authorized Documents",
  "Recruitment Policies",
  "Fraud Case Documents",
];

export const COMPANY_DEFAULT_FOLDERS = [
  "Company Registration",
  "Organization Verification",
  "HR Team Documents",
  "Recruitment Policies",
  "Offer Letter Templates",
  "Issued Offer Records",
  "Verification Reports",
  "Compliance Documents",
  "Fraud Evidence",
  "Internal Recruitment Documents",
];

export async function ensureDefaultVaultFolders(params: {
  scope: "CANDIDATE" | "HR" | "COMPANY";
  ownerUserId?: string;
  organizationId?: string;
}) {
  const names =
    params.scope === "CANDIDATE"
      ? CANDIDATE_DEFAULT_FOLDERS
      : params.scope === "HR"
      ? HR_DEFAULT_FOLDERS
      : COMPANY_DEFAULT_FOLDERS;

  const existing = await prisma.vaultFolder.findMany({
    where: {
      scope: params.scope,
      ...(params.scope === "CANDIDATE"
        ? { ownerUserId: params.ownerUserId }
        : { organizationId: params.organizationId }),
    },
  });

  const existingNames = new Set(existing.map((f) => f.name));
  const missing = names.filter((n) => !existingNames.has(n));

  if (missing.length > 0) {
    await prisma.vaultFolder.createMany({
      data: missing.map((name) => ({
        name,
        scope: params.scope,
        ownerUserId: params.scope === "CANDIDATE" ? params.ownerUserId! : null,
        organizationId:
          params.scope !== "CANDIDATE" ? params.organizationId! : null,
        isDefault: true,
      })),
    });
  }

  return prisma.vaultFolder.findMany({
    where: {
      scope: params.scope,
      ...(params.scope === "CANDIDATE"
        ? { ownerUserId: params.ownerUserId }
        : { organizationId: params.organizationId }),
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function getOrInitStorageQuota(params: {
  scope: "CANDIDATE" | "COMPANY";
  ownerUserId?: string;
  organizationId?: string;
}) {
  const maxBytes =
    params.scope === "CANDIDATE"
      ? Number(process.env.VAULT_CANDIDATE_QUOTA_BYTES) || 1_073_741_824
      : Number(process.env.VAULT_COMPANY_QUOTA_BYTES) || 5_368_709_120;
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new Error("Vault quota must be a positive safe integer.");
  }

  if (params.scope === "CANDIDATE" && params.ownerUserId) {
    const agg = await prisma.vaultFile.aggregate({
      where: { ownerUserId: params.ownerUserId, scope: "CANDIDATE" },
      _sum: { fileSize: true },
    });
    const usedBytes = agg._sum.fileSize ?? 0;
    const quota = await prisma.storageQuota.upsert({
      where: { ownerUserId: params.ownerUserId },
      create: {
        ownerUserId: params.ownerUserId,
        scope: "CANDIDATE",
        maxBytes,
        usedBytes,
      },
      update: { maxBytes, usedBytes },
    });
    return { ...quota, maxBytes: Number(quota.maxBytes), usedBytes: Number(quota.usedBytes) };
  }

  if (params.organizationId) {
    const agg = await prisma.vaultFile.aggregate({
      where: { organizationId: params.organizationId },
      _sum: { fileSize: true },
    });
    const usedBytes = agg._sum.fileSize ?? 0;
    const quota = await prisma.storageQuota.upsert({
      where: { organizationId: params.organizationId },
      create: {
        organizationId: params.organizationId,
        scope: "COMPANY",
        maxBytes,
        usedBytes,
      },
      update: { maxBytes, usedBytes },
    });
    return { ...quota, maxBytes: Number(quota.maxBytes), usedBytes: Number(quota.usedBytes) };
  }

  throw new Error("Invalid quota scope.");
}

export function suggestDocumentCategory(
  filename: string,
  extractedText = ""
): string {
  const combined = `${filename} ${extractedText}`.toLowerCase();
  if (combined.includes("offer") || combined.includes("ctc") || combined.includes("appointment")) {
    return "Offer Letter";
  }
  if (combined.includes("payslip") || combined.includes("salary slip")) {
    return "Salary Slip";
  }
  if (combined.includes("resume") || combined.includes("curriculum vitae") || combined.includes("cv")) {
    return "Resume";
  }
  if (combined.includes("experience") || combined.includes("relieving")) {
    return "Experience Certificate";
  }
  if (combined.includes("internship")) {
    return "Internship Certificate";
  }
  if (combined.includes("contract") || combined.includes("agreement")) {
    return "Employment Contract";
  }
  if (
    combined.includes("degree") ||
    combined.includes("marksheet") ||
    combined.includes("university") ||
    combined.includes("transcript")
  ) {
    return "Educational Certificate";
  }
  return "Other";
}
