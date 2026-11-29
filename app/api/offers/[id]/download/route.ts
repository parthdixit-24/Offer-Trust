import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readStoredFile } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  const doc = await prisma.offerDocument.findUnique({
    where: { id },
  });

  if (doc) {
    if (
      doc.uploadedByUserId !== auth.user.id &&
      auth.user.role !== "PLATFORM_ADMIN"
    ) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    const buf = readStoredFile(doc.storagePath);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.originalFilename}"`,
        "Cache-Control": "no-store, private",
      },
    });
  }

  const offer = await prisma.offer.findUnique({
    where: { id },
    include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
  });

  if (!offer || !offer.versions[0]?.pdfStoragePath) {
    return NextResponse.json({ error: "Offer PDF not found." }, { status: 404 });
  }

  const isCandidateOwner =
    offer.candidateId === auth.user.id ||
    offer.candidateEmail === auth.user.email;
  const orgIds = auth.user.memberships
    .filter((m) => m.status === "APPROVED")
    .map((m) => m.organizationId);
  const isOrgMember =
    offer.organizationId && orgIds.includes(offer.organizationId);

  if (!isCandidateOwner && !isOrgMember && auth.user.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const buf = readStoredFile(offer.versions[0].pdfStoragePath);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${offer.offerRef}-v${offer.currentVersion}.pdf"`,
      "Cache-Control": "no-store, private",
    },
  });
}
