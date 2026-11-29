import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encryptJson } from "@/lib/crypto";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const offerRef =
    typeof body.offerRef === "string" ? body.offerRef.trim().toUpperCase() : "";

  if (!offerRef) {
    return NextResponse.json(
      { error: "Offer Reference is required to claim an offer." },
      { status: 400 }
    );
  }

  const offer = await prisma.offer.findUnique({
    where: { offerRef },
    include: {
      organization: true,
      versions: { orderBy: { versionNumber: "desc" }, take: 1 },
    },
  });

  if (!offer || offer.candidateEmail.toLowerCase() !== auth.user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "No matching issued offer found for your verified email." },
      { status: 404 }
    );
  }

  const latestVersion = offer.versions[0];
  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.offer.update({
      where: { id: offer.id },
      data: {
        candidateId: auth.user.id,
        claimedAt: offer.claimedAt ?? new Date(),
      },
    });

    if (latestVersion) {
      const existingComp = await tx.compensationRecord.findFirst({
        where: { offerId: offer.id, candidateId: auth.user.id },
      });
      if (!existingComp) {
        const encryptedPayload = encryptJson({
          annualCtc: latestVersion.annualRecurringCtc,
          fixedSalary: latestVersion.annualFixed,
          variableCompensation: latestVersion.annualVariable,
          joiningBonus: latestVersion.joiningBonus,
          currency: latestVersion.currency,
          verificationStatus: "VERIFIED_BY_ISSUER",
          verifiedAt: new Date().toISOString(),
        });
        await tx.compensationRecord.create({
          data: {
            candidateId: auth.user.id,
            offerId: offer.id,
            companyName: offer.organization?.name || offer.claimedCompanyName,
            jobTitle: latestVersion.jobTitle,
            currency: latestVersion.currency,
            encryptedPayload,
            isIssuerVerified: true,
            verifiedAt: new Date(),
          },
        });
      }
    }

    return claimed;
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: "CANDIDATE",
    organizationId: offer.organizationId,
    action: "OFFER_CLAIMED",
    resourceType: "Offer",
    resourceId: offer.id,
    metadata: { offerRef: offer.offerRef },
  });

  return NextResponse.json({ offer: updated });
}
