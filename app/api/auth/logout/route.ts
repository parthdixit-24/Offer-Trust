import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";

export async function POST() {
  try {
    const ctx = await getSessionContext();
    if (ctx) {
      await prisma.session.update({
        where: { id: ctx.session.id },
        data: { revokedAt: new Date() },
      });
      await recordAuditEvent({
        actorId: ctx.user.id,
        actorRole: ctx.user.role,
        action: "USER_LOGOUT",
        resourceType: "Session",
        resourceId: ctx.session.id,
      });
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  }
}
