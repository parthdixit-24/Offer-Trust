import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fraudReportSchema } from "@/lib/validation";
import { generateCaseNumber } from "@/lib/crypto";
import { validateAndStoreFile } from "@/lib/storage";
import { recordAuditEvent } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function GET() {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.user.role === "PLATFORM_ADMIN") {
    const reports = await prisma.fraudReport.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        fraudCase: {
          include: {
            notes: true,
            decisions: true,
            registryEntries: true,
          },
        },
        evidence: {
          select: {
            id: true,
            originalFilename: true,
            mimeType: true,
            fileSize: true,
            sha256Hash: true,
            reviewStatus: true,
            submittedAt: true,
          },
        },
      },
    });
    return NextResponse.json({ reports });
  }

  const orgIds = auth.user.memberships
    .filter((m) => m.status === "APPROVED")
    .map((m) => m.organizationId);

  const reports = await prisma.fraudReport.findMany({
    where: {
      OR: [
        { reporterUserId: auth.user.id },
        ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      fraudCase: {
        include: {
          decisions: true,
        },
      },
      evidence: {
        select: {
          id: true,
          originalFilename: true,
          sha256Hash: true,
          reviewStatus: true,
          submittedAt: true,
        },
      },
    },
  });

  return NextResponse.json({ reports });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawPayload: Record<string, unknown> = {};
    let evidenceFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      for (const [k, v] of fd.entries()) {
        if (k === "evidence" && v instanceof File && v.size > 0) {
          evidenceFile = v;
        } else if (typeof v === "string") {
          rawPayload[k] = v;
        }
      }
    } else {
      rawPayload = await req.json();
    }

    const parsed = fraudReportSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid fraud report." },
        { status: 400 }
      );
    }

    let storedEvidence: ReturnType<typeof validateAndStoreFile> | null = null;
    if (evidenceFile) {
      const buf = Buffer.from(await evidenceFile.arrayBuffer());
      storedEvidence = validateAndStoreFile({
        buffer: buf,
        originalName: evidenceFile.name,
        declaredMime: evidenceFile.type,
        kind: "evidence",
      });
    }

    const caseNumber = generateCaseNumber();
    const d = parsed.data;

    const report = await prisma.fraudReport.create({
      data: {
        caseNumber,
        reporterUserId: auth.user.id,
        offerId: d.offerId || null,
        title: d.title,
        category: d.category,
        description: d.description,
        suspectedOrgName: d.suspectedOrgName || null,
        suspectedRecruiter: d.suspectedRecruiter || null,
        suspectedDomain: d.suspectedDomain || null,
        incidentDate: d.incidentDate ? new Date(d.incidentDate) : null,
        fraudCase: {
          create: {
            status: "SUBMITTED",
            severity:
              d.category === "RECRUITMENT_PAYMENT_SCAM" ||
              d.category === "FAKE_OFFER_LETTER"
                ? "HIGH"
                : "MEDIUM",
          },
        },
        ...(storedEvidence && evidenceFile
          ? {
              evidence: {
                create: {
                  submittedById: auth.user.id,
                  originalFilename: evidenceFile.name,
                  storedFilename: storedEvidence.storedFilename,
                  storagePath: storedEvidence.storagePath,
                  mimeType: storedEvidence.mimeType,
                  fileSize: storedEvidence.fileSize,
                  sha256Hash: storedEvidence.sha256Hash,
                },
              },
            }
          : {}),
      },
      include: { fraudCase: true, evidence: true },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "FRAUD_REPORT_SUBMITTED",
      resourceType: "FraudReport",
      resourceId: report.id,
      metadata: { caseNumber, category: d.category },
    });

    await createNotification({
      userId: auth.user.id,
      type: "FRAUD_REPORT_SUBMITTED",
      title: `Fraud report ${caseNumber} submitted`,
      message: "Your report and evidence have been logged for administrator review.",
      linkUrl: "/dashboard/candidate/fraud",
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit fraud report.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
