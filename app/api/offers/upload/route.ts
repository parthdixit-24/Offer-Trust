import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { validateAndStoreFile } from "@/lib/storage";
import { prisma } from "@/lib/db";
import { runOfferVerificationPipeline } from "@/services/verification-pipeline";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR", "COMPANY_ADMIN"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit(`upload:${auth.user.id}`, 15, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF, PNG, or JPEG file." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const stored = validateAndStoreFile({
      buffer,
      originalName: file.name,
      declaredMime: file.type,
      kind: "uploads",
    });

    const strField = (key: string) => {
      const v = formData.get(key);
      return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
    };
    const intField = (key: string) => {
      const v = formData.get(key);
      if (typeof v !== "string" || !v.trim()) return null;
      const n = parseInt(v.replace(/[,₹\s]/g, ""), 10);
      return Number.isNaN(n) ? null : n;
    };

    const doc = await prisma.offerDocument.create({
      data: {
        uploadedByUserId: auth.user.id,
        originalFilename: file.name,
        storedFilename: stored.storedFilename,
        storagePath: stored.storagePath,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
        sha256Hash: stored.sha256Hash,
        sourceType:
          auth.user.role === "CANDIDATE" ? "CANDIDATE_UPLOAD" : "HR_UPLOAD",
        claimedCompanyName: strField("companyName"),
        claimedJobTitle: strField("jobTitle"),
        claimedOfferRef: strField("offerRef"),
        claimedRecruiterEmail: strField("recruiterEmail"),
        claimedIssueDate: strField("issueDate"),
        claimedJoiningDate: strField("joiningDate"),
        claimedAnnualCtc: intField("annualCtc"),
        claimedFixedComp: intField("fixedSalary"),
        claimedVariableComp: intField("variableCompensation"),
        claimedJoiningBonus: intField("joiningBonus"),
        claimedLocation: strField("location"),
      },
    });

    await recordAuditEvent({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "OFFER_DOCUMENT_UPLOADED",
      resourceType: "OfferDocument",
      resourceId: doc.id,
      metadata: {
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
        sha256Hash: stored.sha256Hash,
      },
    });

    const pipelineResult = await runOfferVerificationPipeline({
      documentId: doc.id,
      buffer,
      mimeType: stored.mimeType,
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
    });

    const updatedDoc = await prisma.offerDocument.findUnique({
      where: { id: doc.id },
      include: {
        analysis: true,
        verificationResults: {
          orderBy: { analyzedAt: "desc" },
          include: { ruleResults: true },
        },
        duplicateSource: true,
      },
    });

    return NextResponse.json(
      {
        document: updatedDoc,
        verificationResult: pipelineResult.verificationResult,
        duplicateOutcome: pipelineResult.duplicateOutcome,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload processing failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
