import { prisma } from "./db";
import { sha256String } from "./crypto";

export interface AuditInput {
  actorId?: string | null;
  actorRole: string;
  organizationId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
}

const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

function computeAuditHash(params: {
  sequenceNumber: number;
  actorId: string | null;
  actorRole: string;
  organizationId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadataJson: string | null;
  previousHash: string;
  createdAtIso: string;
}): string {
  const canonical = JSON.stringify({
    sequenceNumber: params.sequenceNumber,
    actorId: params.actorId,
    actorRole: params.actorRole,
    organizationId: params.organizationId,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    metadataJson: params.metadataJson,
    previousHash: params.previousHash,
    createdAtIso: params.createdAtIso,
  });
  return sha256String(canonical);
}

export async function recordAuditEvent(input: AuditInput) {
  const metadataJson = input.metadata ? JSON.stringify(input.metadata) : null;
  const createdAt = new Date();
  const createdAtIso = createdAt.toISOString();

  return prisma.$transaction(async (tx) => {
    const last = await tx.auditLog.findFirst({
      orderBy: { sequenceNumber: "desc" },
      select: { sequenceNumber: true, currentHash: true },
    });

    const sequenceNumber = (last?.sequenceNumber ?? 0) + 1;
    const previousHash = last?.currentHash ?? GENESIS_HASH;
    const currentHash = computeAuditHash({
      sequenceNumber,
      actorId: input.actorId ?? null,
      actorRole: input.actorRole,
      organizationId: input.organizationId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadataJson,
      previousHash,
      createdAtIso,
    });

    return tx.auditLog.create({
      data: {
        sequenceNumber,
        actorId: input.actorId ?? null,
        actorRole: input.actorRole,
        organizationId: input.organizationId ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        metadataJson,
        previousHash,
        currentHash,
        createdAt,
      },
    });
  });
}

export async function verifyAuditChain(): Promise<{
  valid: boolean;
  totalEvents: number;
  brokenAtSequence: number | null;
  details: string;
}> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { sequenceNumber: "asc" },
  });

  if (logs.length === 0) {
    return {
      valid: true,
      totalEvents: 0,
      brokenAtSequence: null,
      details: "No audit events recorded yet.",
    };
  }

  let expectedPrev = GENESIS_HASH;
  for (const entry of logs) {
    if (entry.previousHash !== expectedPrev) {
      return {
        valid: false,
        totalEvents: logs.length,
        brokenAtSequence: entry.sequenceNumber,
        details: `Previous hash mismatch at sequence #${entry.sequenceNumber}.`,
      };
    }
    const recomputed = computeAuditHash({
      sequenceNumber: entry.sequenceNumber,
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      organizationId: entry.organizationId,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      metadataJson: entry.metadataJson,
      previousHash: entry.previousHash,
      createdAtIso: entry.createdAt.toISOString(),
    });
    if (recomputed !== entry.currentHash) {
      return {
        valid: false,
        totalEvents: logs.length,
        brokenAtSequence: entry.sequenceNumber,
        details: `Hash integrity mismatch at sequence #${entry.sequenceNumber}.`,
      };
    }
    expectedPrev = entry.currentHash;
  }

  return {
    valid: true,
    totalEvents: logs.length,
    brokenAtSequence: null,
    details: `All ${logs.length} audit events verified with intact SHA-256 hash chain.`,
  };
}
