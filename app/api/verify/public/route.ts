import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyCanonicalSignature } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rl = checkRateLimit(`public-verify:${ip}`, 40, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification requests. Please try again shortly." },
      { status: 429 }
    );
  }

  const token = req.nextUrl.searchParams.get("token")?.trim();
  if (!token) {
    return NextResponse.json(
      { error: "Please provide an OfferTrust Reference ID or Verification Token." },
      { status: 400 }
    );
  }

  const offer = await prisma.offer.findFirst({
    where: {
      OR: [
        { publicToken: token },
        { offerRef: token.toUpperCase() },
      ],
    },
    include: {
      organization: {
        select: {
          name: true,
          primaryDomain: true,
          verificationStatus: true,
        },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        select: {
          versionNumber: true,
          jobTitle: true,
          issueDate: true,
          canonicalPayloadJson: true,
          pdfSha256: true,
        },
      },
      digitalSignatures: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
    },
  });

  if (!offer) {
    return NextResponse.json(
      {
        found: false,
        message:
          "No OfferTrust record matched that ID or verification token. Note: an unregistered offer is not automatically fraudulent.",
      },
      { status: 404 }
    );
  }

  const latestVersion = offer.versions[0];
  const latestSig = offer.digitalSignatures[0];
  const signatureValid =
    latestSig && latestVersion?.canonicalPayloadJson
      ? verifyCanonicalSignature(
          latestVersion.canonicalPayloadJson,
          latestSig.signature,
          latestSig.publicKeyPem
        )
      : false;

  // Strictly non-sensitive public response (NO candidate name, email, phone, or compensation!)
  return NextResponse.json({
    found: true,
    offerRef: offer.offerRef,
    status: offer.status,
    currentVersion: offer.currentVersion,
    issuerName: offer.organization?.name ?? offer.claimedCompanyName,
    issuerDomain: offer.organization?.primaryDomain ?? null,
    issuerVerificationStatus:
      offer.organization?.verificationStatus ?? "UNREGISTERED",
    jobTitle: latestVersion?.jobTitle ?? null,
    issueDate: latestVersion?.issueDate ?? null,
    signatureValid,
    signatureKeyId: latestSig?.keyId ?? null,
    revokedAt: offer.revokedAt,
    revocationReason: offer.status === "REVOKED" ? offer.revocationReason : null,
  });
}
