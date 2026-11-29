import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyAuditChain } from "@/lib/audit";

export async function GET() {
  const auth = await requireRole(["PLATFORM_ADMIN", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "COMPANY_ADMIN") {
    const orgIds = auth.user.memberships.map((m) => m.organizationId);
    const logs = await prisma.auditLog.findMany({
      where: { organizationId: { in: orgIds } },
      orderBy: { sequenceNumber: "desc" },
      take: 100,
    });
    return NextResponse.json({ logs });
  }

  const [logs, integrity] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { sequenceNumber: "desc" },
      take: 150,
    }),
    verifyAuditChain(),
  ]);

  return NextResponse.json({ logs, integrity });
}
