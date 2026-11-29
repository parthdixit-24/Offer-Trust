import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { candidateRegisterSchema } from "@/lib/validation";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = candidateRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration data." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "CANDIDATE",
        status: "ACTIVE",
        emailVerified: true,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            fullName: parsed.data.fullName.trim(),
            phone: parsed.data.phone?.trim() || null,
            professionalStatus: parsed.data.professionalStatus?.trim() || "Job Seeker",
            acceptedTermsAt: new Date(),
          },
        },
        preferences: {
          create: {},
        },
      },
    });

    await createSession(user.id);
    await recordAuditEvent({
      actorId: user.id,
      actorRole: "CANDIDATE",
      action: "CANDIDATE_REGISTERED",
      resourceType: "User",
      resourceId: user.id,
    });
    await createNotification({
      userId: user.id,
      type: "WELCOME",
      title: "Welcome to OfferTrust",
      message: "Your candidate account is ready. Upload an offer letter to begin verification.",
      linkUrl: "/dashboard/candidate/upload",
    });

    return NextResponse.json(
      { ok: true, redirectTo: "/dashboard/candidate" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Candidate register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
