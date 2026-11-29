import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: ctx.user.id,
      email: ctx.user.email,
      role: ctx.user.role,
      status: ctx.user.status,
      emailVerified: ctx.user.emailVerified,
      profile: ctx.user.profile,
      preferences: ctx.user.preferences,
      memberships: ctx.user.memberships,
    },
    csrfToken: ctx.session.csrfToken,
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  const body = await req.json();
  const fullName =
    typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : undefined;
  const phone =
    typeof body.phone === "string" ? body.phone.trim().slice(0, 20) : undefined;
  const professionalStatus =
    typeof body.professionalStatus === "string"
      ? body.professionalStatus.trim().slice(0, 80)
      : undefined;

  if (fullName || phone !== undefined || professionalStatus !== undefined) {
    await prisma.userProfile.update({
      where: { userId: ctx.user.id },
      data: {
        ...(fullName ? { fullName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(professionalStatus !== undefined ? { professionalStatus } : {}),
      },
    });
  }

  return NextResponse.json({ ok: true });
}
