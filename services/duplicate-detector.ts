import { DuplicateCategory } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeDocumentText } from "./document-parser";

export const DUPLICATE_SIMILARITY_THRESHOLD = 0.85;

export function computeTokenJaccardSimilarity(a: string, b: string): number {
  const tokensA = new Set(
    normalizeDocumentText(a)
      .split(" ")
      .filter((t) => t.length > 2)
  );
  const tokensB = new Set(
    normalizeDocumentText(b)
      .split(" ")
      .filter((t) => t.length > 2)
  );

  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicateCheckInput {
  documentId: string;
  uploadedByUserId: string;
  sha256Hash: string;
  normalizedText: string;
  claimedOfferRef: string | null;
  claimedCompanyName: string | null;
  claimedAnnualCtc: number | null;
  claimedJobTitle: string | null;
}

export interface DuplicateCheckOutcome {
  category: DuplicateCategory;
  matches: Array<{
    matchedDocumentId: string;
    matchLevel: "EXACT_HASH" | "TEXT_SIMILARITY" | "STRUCTURED_REF" | "CONFLICTING_RECORD";
    similarityScore: number;
    category: DuplicateCategory;
    details: string;
  }>;
  summary: string;
}

export async function runDuplicateDetection(
  input: DuplicateCheckInput
): Promise<DuplicateCheckOutcome> {
  const matches: DuplicateCheckOutcome["matches"] = [];

  // Level 1: Exact SHA-256 hash match
  const exactMatches = await prisma.offerDocument.findMany({
    where: {
      sha256Hash: input.sha256Hash,
      id: { not: input.documentId },
    },
    select: {
      id: true,
      uploadedByUserId: true,
      claimedOfferRef: true,
      createdAt: true,
    },
  });

  for (const m of exactMatches) {
    const isSameOwner = m.uploadedByUserId === input.uploadedByUserId;
    matches.push({
      matchedDocumentId: m.id,
      matchLevel: "EXACT_HASH",
      similarityScore: 100,
      category: isSameOwner ? "EXISTING_UPLOAD" : "MANUAL_REVIEW_REQUIRED",
      details: isSameOwner
        ? "Byte-for-byte identical file already uploaded by your account."
        : "Byte-for-byte identical file exists in another record (details withheld for privacy; escalated for review).",
    });
  }

  // Level 2 & 3 & 4: Check documents with same offer reference or same user's recent uploads
  const candidatePool = await prisma.offerDocument.findMany({
    where: {
      id: { not: input.documentId },
      OR: [
        ...(input.claimedOfferRef ? [{ claimedOfferRef: input.claimedOfferRef }] : []),
        { uploadedByUserId: input.uploadedByUserId },
      ],
    },
    take: 50,
    select: {
      id: true,
      uploadedByUserId: true,
      sha256Hash: true,
      extractedText: true,
      claimedOfferRef: true,
      claimedCompanyName: true,
      claimedAnnualCtc: true,
      claimedJobTitle: true,
    },
  });

  for (const other of candidatePool) {
    if (other.sha256Hash === input.sha256Hash) continue;

    // Level 4: Conflicting Offer Reference check
    if (
      input.claimedOfferRef &&
      other.claimedOfferRef &&
      input.claimedOfferRef.toUpperCase() === other.claimedOfferRef.toUpperCase()
    ) {
      const ctcDiffers =
        input.claimedAnnualCtc !== null &&
        other.claimedAnnualCtc !== null &&
        input.claimedAnnualCtc !== other.claimedAnnualCtc;
      const titleDiffers =
        input.claimedJobTitle &&
        other.claimedJobTitle &&
        input.claimedJobTitle.toLowerCase() !== other.claimedJobTitle.toLowerCase();

      if (ctcDiffers || titleDiffers) {
        matches.push({
          matchedDocumentId: other.id,
          matchLevel: "CONFLICTING_RECORD",
          similarityScore: 80,
          category: "CONFLICTING_OFFER_RECORD",
          details: `Another document claims Offer Reference ${input.claimedOfferRef} with differing compensation or role details.`,
        });
        continue;
      }
    }

    // Level 2: Text similarity
    if (input.normalizedText && other.extractedText) {
      const sim = computeTokenJaccardSimilarity(input.normalizedText, other.extractedText);
      if (sim >= DUPLICATE_SIMILARITY_THRESHOLD) {
        const isSameOwner = other.uploadedByUserId === input.uploadedByUserId;
        matches.push({
          matchedDocumentId: other.id,
          matchLevel: "TEXT_SIMILARITY",
          similarityScore: Math.round(sim * 100),
          category: isSameOwner ? "PROBABLE_DUPLICATE" : "MANUAL_REVIEW_REQUIRED",
          details: isSameOwner
            ? `High textual similarity (${Math.round(sim * 100)}%) with a previous upload.`
            : "High textual similarity with an existing record (escalated without exposing third-party details).",
        });
      }
    }
  }

  if (matches.length === 0) {
    return {
      category: "NONE",
      matches: [],
      summary: "No duplicate or conflicting offer records detected.",
    };
  }

  // Prioritize highest-severity category
  const priority: DuplicateCategory[] = [
    "CONFLICTING_OFFER_RECORD",
    "MANUAL_REVIEW_REQUIRED",
    "PROBABLE_DUPLICATE",
    "EXISTING_UPLOAD",
    "LEGITIMATE_REVISION",
  ];
  const topCategory =
    priority.find((cat) => matches.some((m) => m.category === cat)) ?? "NONE";

  return {
    category: topCategory,
    matches,
    summary: matches[0].details,
  };
}
