import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decryptJson, encryptJson } from "@/lib/crypto";
import { DecryptedCompensationPayload } from "@/services/consent-enforcer";
import { recordAuditEvent } from "@/lib/audit";

export async function GET() {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const records = await prisma.compensationRecord.findMany({
    where: { candidateId: auth.user.id },
    orderBy: { createdAt: "desc" },
  });

  const decrypted = records.map((r) => ({
    ...decryptJson<DecryptedCompensationPayload>(r.encryptedPayload),
    id: r.id,
    companyName: r.companyName,
    jobTitle: r.jobTitle,
    isIssuerVerified: r.isIssuerVerified,
    verifiedAt: r.verifiedAt,
    createdAt: r.createdAt,
  }));

  return NextResponse.json(
    { records: decrypted },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const companyName = String(body.companyName || "").trim();
    const jobTitle = String(body.jobTitle || "").trim();
    const annualCtc = Math.max(0, parseInt(String(body.annualCtc || 0), 10) || 0);
    const fixedSalary = Math.max(0, parseInt(String(body.fixedSalary || 0), 10) || 0);
    const variableCompensation = Math.max(
      0,
      parseInt(String(body.variableCompensation || 0), 10) || 0
    );
    const joiningBonus = Math.max(0, parseInt(String(body.joiningBonus || 0), 10) || 0);

    if (!companyName || !jobTitle || annualCtc <= 0) {
      return NextResponse.json(
        { error: "Company name, job title, and Annual CTC are required." },
        { status: 400 }
      );
    }

    const encryptedPayload = encryptJson<DecryptedCompensationPayload>({
      annualCtc,
      fixedSalary,
      variableCompensation,
      joiningBonus,
      currency: "INR",
      verificationStatus: "SELF_DECLARED_UNVERIFIED",
      verifiedAt: null,
    });

    const record = await prisma.compensationRecord.create({
      data: {
        candidateId: auth.user.id,
        companyName,
        jobTitle,
        currency: "INR",
        encryptedPayload,
        isIssuerVerified: false,
      },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: "CANDIDATE",
      action: "COMPENSATION_RECORD_ADDED",
      resourceType: "CompensationRecord",
      resourceId: record.id,
    });

    return NextResponse.json({ id: record.id }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to save compensation record." },
      { status: 500 }
    );
  }
}
