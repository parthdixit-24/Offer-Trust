import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, getDashboardPathForRole } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";

const DEMO_EMAIL_BY_ROLE: Record<string, string> = {
  CANDIDATE: "candidate@example.test",
  HR: "hr@example.test",
  COMPANY_ADMIN: "company@example.test",
  PLATFORM_ADMIN: "admin@example.test",
};

export async function POST(req: NextRequest) {
  if (
    process.env.DEMO_MODE !== "true" ||
    process.env.NODE_ENV === "production"
  ) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const role = String(body.role || "");
  const email = DEMO_EMAIL_BY_ROLE[role];
  if (!email) {
    return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return NextResponse.json(
      { error: "Demo account not seeded. Run npm run db:seed." },
      { status: 404 }
    );
  }

  await createSession(user.id);
  await recordAuditEvent({
    actorId: user.id,
    actorRole: user.role,
    action: "DEMO_ROLE_SWITCHED",
    resourceType: "User",
    resourceId: user.id,
  });

  return NextResponse.json({
    ok: true,
    redirectTo: getDashboardPathForRole(user.role),
  });
}
