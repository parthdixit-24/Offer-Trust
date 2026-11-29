import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runRecruitmentScamScan } from "@/services/domain-scanner";

export async function GET() {
  const auth = await requireRole(["CANDIDATE", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const history = await prisma.domainScanResult.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 15,
  });
  return NextResponse.json({ history });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const result = await runRecruitmentScamScan({
    recruiterEmail: body.recruiterEmail,
    claimedOrg: body.claimedOrg,
    claimedWebsite: body.claimedWebsite,
    messageText: body.messageText,
  });

  await prisma.domainScanResult.create({
    data: {
      userId: auth.user.id,
      recruiterEmail: body.recruiterEmail || null,
      claimedOrg: body.claimedOrg || null,
      claimedWebsite: body.claimedWebsite || null,
      riskLevel: result.riskLevel,
      indicatorsJson: JSON.stringify(result.indicators),
    },
  });

  return NextResponse.json(result);
}
