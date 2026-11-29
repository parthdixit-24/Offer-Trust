import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateSecureToken } from "@/lib/crypto";

export async function GET() {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let passport = await prisma.careerPassport.findUnique({
    where: { userId: auth.user.id },
  });

  if (!passport) {
    const shareToken = generateSecureToken(16);
    passport = await prisma.careerPassport.create({
      data: {
        userId: auth.user.id,
        slug: `cp-${generateSecureToken(6)}`,
        displayName: auth.user.profile?.fullName || "OfferTrust Candidate",
        headline: auth.user.profile?.professionalStatus || "Software Professional",
        skillsJson: JSON.stringify(["TypeScript", "React", "Node.js"]),
        educationJson: JSON.stringify([]),
        certificationsJson: JSON.stringify([]),
        shareToken,
        isPublic: false,
      },
    });
  }

  const verifiedOffers = await prisma.offer.findMany({
    where: {
      OR: [{ candidateId: auth.user.id }, { candidateEmail: auth.user.email }],
      status: { in: ["ISSUED", "ACCEPTED"] },
    },
    select: {
      offerRef: true,
      claimedCompanyName: true,
      status: true,
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        select: { jobTitle: true, issueDate: true },
      },
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const shareUrl = passport.shareToken
    ? `${appUrl}/passport/${passport.shareToken}`
    : null;
  const qrDataUrl = shareUrl
    ? await QRCode.toDataURL(shareUrl, { width: 160 })
    : null;

  return NextResponse.json({ passport, verifiedOffers, shareUrl, qrDataUrl });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (typeof body.displayName === "string") {
    data.displayName = body.displayName.trim().slice(0, 120);
  }
  if (typeof body.headline === "string") {
    data.headline = body.headline.trim().slice(0, 160);
  }
  if (Array.isArray(body.skills)) {
    data.skillsJson = JSON.stringify(body.skills.slice(0, 20));
  }
  if (Array.isArray(body.education)) {
    data.educationJson = JSON.stringify(body.education.slice(0, 10));
  }
  if (Array.isArray(body.certifications)) {
    data.certificationsJson = JSON.stringify(body.certifications.slice(0, 15));
  }
  if (typeof body.showVerifiedOffers === "boolean") {
    data.showVerifiedOffers = body.showVerifiedOffers;
  }
  if (typeof body.showCertifications === "boolean") {
    data.showCertifications = body.showCertifications;
  }
  if (typeof body.isPublic === "boolean") {
    data.isPublic = body.isPublic;
    if (body.isPublic) data.revokedAt = null;
  }
  if (body.action === "REVOKE_LINK") {
    data.isPublic = false;
    data.revokedAt = new Date();
    data.shareToken = generateSecureToken(16);
  }

  const updated = await prisma.careerPassport.update({
    where: { userId: auth.user.id },
    data,
  });

  return NextResponse.json({ passport: updated });
}
