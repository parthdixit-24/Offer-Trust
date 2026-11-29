import { prisma } from "@/lib/db";
import { decryptJson } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";

export interface DecryptedCompensationPayload {
  annualCtc: number;
  fixedSalary: number;
  variableCompensation: number;
  joiningBonus: number;
  currency: string;
  verificationStatus: string;
  verifiedAt?: string | null;
}

export function computeConsentExpiry(duration: string): {
  expiresAt: Date;
  isOneTime: boolean;
  maxAccesses: number | null;
} {
  const now = Date.now();
  switch (duration) {
    case "ONE_TIME":
      return {
        expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
        isOneTime: true,
        maxAccesses: 1,
      };
    case "24_HOURS":
      return {
        expiresAt: new Date(now + 24 * 60 * 60 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
    case "7_DAYS":
      return {
        expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
    case "30_DAYS":
    default:
      return {
        expiresAt: new Date(now + 30 * 24 * 60 * 60 * 1000),
        isOneTime: false,
        maxAccesses: null,
      };
  }
}

export function filterCompensationFields(
  payload: DecryptedCompensationPayload,
  approvedFields: string[]
): Partial<DecryptedCompensationPayload> {
  const allowed = new Set(approvedFields);
  const filtered: Partial<DecryptedCompensationPayload> = {};
  if (allowed.has("annualCtc")) filtered.annualCtc = payload.annualCtc;
  if (allowed.has("fixedSalary")) filtered.fixedSalary = payload.fixedSalary;
  if (allowed.has("variableCompensation"))
    filtered.variableCompensation = payload.variableCompensation;
  if (allowed.has("joiningBonus")) filtered.joiningBonus = payload.joiningBonus;
  if (allowed.has("currency")) filtered.currency = payload.currency;
  if (allowed.has("verificationStatus"))
    filtered.verificationStatus = payload.verificationStatus;
  return filtered;
}

export async function accessAuthorizedCompensation(params: {
  consentRequestId: string;
  accessorUserId: string;
  accessorOrganizationId: string;
  ipAddress?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const req = await tx.consentRequest.findUnique({
      where: { id: params.consentRequestId },
      include: {
        grant: { include: { fields: true } },
        compensationRecord: true,
      },
    });

    if (!req) {
      return { ok: false as const, status: 404, error: "Consent request not found." };
    }
    if (
      req.requesterUserId !== params.accessorUserId ||
      req.organizationId !== params.accessorOrganizationId
    ) {
      return {
        ok: false as const,
        status: 403,
        error: "Unauthorized: you are not the authorized requester for this consent.",
      };
    }
    if (!req.grant || (req.status !== "APPROVED" && req.status !== "PARTIALLY_APPROVED")) {
      return { ok: false as const, status: 403, error: "Consent has not been granted." };
    }
    if (req.grant.revokedAt) {
      return { ok: false as const, status: 403, error: "Consent has been revoked." };
    }
    if (req.grant.expiresAt <= new Date()) {
      await tx.consentRequest.update({
        where: { id: req.id },
        data: { status: "EXPIRED" },
      });
      return { ok: false as const, status: 403, error: "Consent has expired." };
    }
    if (
      req.grant.maxAccesses !== null &&
      req.grant.accessCount >= req.grant.maxAccesses
    ) {
      return {
        ok: false as const,
        status: 403,
        error: "One-time access limit has already been consumed.",
      };
    }
    if (!req.compensationRecord) {
      return {
        ok: false as const,
        status: 404,
        error: "No compensation record linked to this consent request.",
      };
    }

    // Atomic conditional increment for one-time / max-access enforcement
    const updatedGrant = await tx.consentGrant.updateMany({
      where: {
        id: req.grant.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        ...(req.grant.maxAccesses !== null
          ? { accessCount: { lt: req.grant.maxAccesses } }
          : {}),
      },
      data: { accessCount: { increment: 1 } },
    });

    if (updatedGrant.count === 0) {
      return {
        ok: false as const,
        status: 403,
        error: "Consent access limit reached or consent invalidated concurrently.",
      };
    }

    const approvedFields = req.grant.fields
      .filter((f) => f.approved)
      .map((f) => f.fieldName);

    const decrypted = decryptJson<DecryptedCompensationPayload>(
      req.compensationRecord.encryptedPayload
    );
    const filtered = filterCompensationFields(decrypted, approvedFields);

    await tx.consentAccessLog.create({
      data: {
        consentGrantId: req.grant.id,
        accessorUserId: params.accessorUserId,
        fieldsViewed: JSON.stringify(approvedFields),
        ipAddress: params.ipAddress ?? null,
      },
    });

    return {
      ok: true as const,
      data: {
        companyName: req.compensationRecord.companyName,
        jobTitle: req.compensationRecord.jobTitle,
        isIssuerVerified: req.compensationRecord.isIssuerVerified,
        approvedFields,
        compensation: filtered,
        expiresAt: req.grant.expiresAt,
        accessCount: req.grant.accessCount + 1,
        maxAccesses: req.grant.maxAccesses,
      },
    };
  });

  if (result.ok) {
    await recordAuditEvent({
      actorId: params.accessorUserId,
      actorRole: "HR",
      organizationId: params.accessorOrganizationId,
      action: "CONSENT_COMPENSATION_ACCESSED",
      resourceType: "ConsentRequest",
      resourceId: params.consentRequestId,
      metadata: {
        approvedFields: result.data.approvedFields,
        accessCount: result.data.accessCount,
      },
    });
  }

  return result;
}
