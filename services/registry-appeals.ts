import { prisma } from "@/lib/db";

export type AppealDecision = "APPROVED" | "REJECTED";

export function isIndependentAppealReviewer(
  reviewerId: string,
  entry: {
    decidedById: string;
    fraudCase: { decisions: { decidedById: string; outcome: string }[] };
  }
) {
  return entry.decidedById !== reviewerId && !entry.fraudCase.decisions.some(
    (item) => item.outcome === "CONFIRMED_FRAUD" && item.decidedById === reviewerId
  );
}

export async function reviewRegistryAppeal(
  appealId: string,
  reviewerId: string,
  decision: AppealDecision,
  reason: string
) {
  return prisma.$transaction(async (tx) => {
    const appeal = await tx.appeal.findUnique({
      where: { id: appealId },
      include: {
        registryEntry: {
          include: { fraudCase: { include: { decisions: { select: { decidedById: true, outcome: true } } } } },
        },
      },
    });
    if (!appeal) return { ok: false, status: 404, error: "Appeal not found." } as const;

    const entry = appeal.registryEntry;
    if (!isIndependentAppealReviewer(reviewerId, entry)) {
      return { ok: false, status: 403, error: "An administrator independent of the original decision must review this appeal." } as const;
    }

    const changed = await tx.appeal.updateMany({
      where: { id: appealId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
      data: { status: decision, reviewedById: reviewerId, reviewDecision: reason, reviewedAt: new Date() },
    });
    if (changed.count === 0) {
      return { ok: false, status: 409, error: "This appeal has already been reviewed." } as const;
    }

    if (decision === "APPROVED") {
      await tx.registryEntry.updateMany({
        where: { id: entry.id, status: { in: ["CONFIRMED_FRAUD", "RESTRICTED", "UNDER_APPEAL"] } },
        data: { status: "CLEARED", isPublic: false },
      });
    }

    return { ok: true, submittedById: appeal.submittedById } as const;
  });
}
