import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getSmartAssistantForUser } from "@/services/smart-assistant";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const recommendations = await getSmartAssistantForUser({
    userId: auth.user.id,
    role: auth.user.role,
    memberships: auth.user.memberships,
  });

  return NextResponse.json({
    engine: "DETERMINISTIC_CONTEXT_RULES",
    recommendations,
  });
}
