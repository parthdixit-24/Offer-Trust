import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const status = req.nextUrl.searchParams.get("status") || "";

  const companies = await prisma.organization.findMany({
    where: {
      ...(status ? { verificationStatus: status as never } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { industry: { contains: q } },
              { primaryDomain: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: [{ verificationStatus: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      industry: true,
      companySize: true,
      website: true,
      primaryDomain: true,
      verificationStatus: true,
      verifiedAt: true,
      publicDescription: true,
      domains: {
        where: { verified: true },
        select: { domain: true, isPrimary: true },
      },
      registryEntries: {
        where: { isPublic: true },
        select: { entryCode: true, scamType: true, status: true },
      },
    },
  });

  return NextResponse.json({
    companies,
    notice:
      "A Verified badge indicates the organization completed OfferTrust identity review. It does not guarantee that every external email claiming that name is authentic.",
  });
}
