import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { reviewRegistryAppeal } from "@/services/registry-appeals";

it("requires independent review, preserves a restriction on rejection, and clears it on approval", async () => {
  const demoEntry = await prisma.registryEntry.findUniqueOrThrow({
    where: { entryCode: "OTR-2026-DEMO01" },
    include: { appeals: { select: { submittedById: true }, take: 1 } },
  });
  const submitter = demoEntry.appeals[0].submittedById;
  const accounts = await prisma.user.createManyAndReturn({
    data: ["publisher", "reviewer"].map((role) => ({
      email: `${role}-${randomUUID()}@example.test`,
      role: "PLATFORM_ADMIN",
      passwordHash: "unused-in-test",
    })),
  });
  const publisher = accounts.find((account) => account.email.startsWith("publisher-"))!;
  const reviewer = accounts.find((account) => account.email.startsWith("reviewer-"))!;

  try {
    const entry = await prisma.registryEntry.create({
      data: {
        entryCode: `appeal-test-${randomUUID()}`,
        fraudCaseId: demoEntry.fraudCaseId,
        entityType: "DOMAIN",
        identifierValue: "appeal-test.example.test",
        scamType: "Synthetic test",
        publicSummary: "Synthetic test entry",
        justification: "Synthetic test entry",
        severity: "HIGH",
        status: "RESTRICTED",
        isPublic: true,
        decidedById: publisher.id,
      },
    });
    const submitAppeal = () => prisma.appeal.create({
      data: {
        submittedById: submitter,
        registryEntryId: entry.id,
        reason: "New documentation for independent review",
      },
    });
    const first = await submitAppeal();

    for (const blockedId of [publisher.id, demoEntry.decidedById]) {
      expect(await reviewRegistryAppeal(first.id, blockedId, "APPROVED", "Review reason"))
        .toMatchObject({ ok: false, status: 403 });
    }

    expect(await reviewRegistryAppeal(first.id, reviewer.id, "REJECTED", "Evidence supports the restriction."))
      .toMatchObject({ ok: true });
    expect(await reviewRegistryAppeal(first.id, reviewer.id, "APPROVED", "Review cannot be repeated."))
      .toMatchObject({ ok: false, status: 409 });
    const readEntry = () => prisma.registryEntry.findUnique({ where: { id: entry.id } });
    expect(await readEntry()).toMatchObject({ status: "RESTRICTED", isPublic: true });

    const second = await submitAppeal();
    expect(await reviewRegistryAppeal(second.id, reviewer.id, "APPROVED", "New evidence supports removal."))
      .toMatchObject({ ok: true });
    expect(await readEntry()).toMatchObject({ status: "CLEARED", isPublic: false });
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: accounts.map((account) => account.id) } } });
  }
});
