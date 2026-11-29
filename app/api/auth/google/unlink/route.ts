import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";

export async function POST() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const oauths = await prisma.oAuthAccount.findMany({
    where: { userId: auth.user.id, provider: "google" },
  });
  if (oauths.length === 0) {
    return NextResponse.json(
      { error: "No linked Google account found." },
      { status: 404 }
    );
  }

  // Prevent lockout if user has never set a known password (check passwordHash presence)
  if (!auth.user.passwordHash) {
    return NextResponse.json(
      { error: "Set a password before unlinking your final authentication provider." },
      { status: 400 }
    );
  }

  await prisma.oAuthAccount.deleteMany({
    where: { userId: auth.user.id, provider: "google" },
  });

  await recordAuditEvent({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "GOOGLE_ACCOUNT_UNLINKED",
    resourceType: "User",
    resourceId: auth.user.id,
  });

  return NextResponse.json({ ok: true });
}
