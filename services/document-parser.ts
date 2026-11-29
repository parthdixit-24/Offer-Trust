import { extractText } from "unpdf";
import { sha256String } from "@/lib/crypto";

export interface ExtractedOfferFields {
  candidateName: string | null;
  companyName: string | null;
  jobTitle: string | null;
  offerRef: string | null;
  publicToken: string | null;
  issueDate: string | null;
  joiningDate: string | null;
  acceptanceDeadline: string | null;
  annualCtc: number | null;
  fixedSalary: number | null;
  variableCompensation: number | null;
  joiningBonus: number | null;
  currency: string;
  recruiterName: string | null;
  recruiterEmail: string | null;
  companyWebsite: string | null;
}

export interface DocumentParseResult {
  rawText: string;
  normalizedText: string;
  normalizedTextHash: string;
  extractionMethod: "PDF_TEXT" | "OCR_TESSERACT" | "INCOMPLETE";
  extractionConfidence: number;
  ocrUsed: boolean;
  fields: ExtractedOfferFields;
  errorMessage?: string;
}

export function normalizeDocumentText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[^\w\s@.\-/:₹]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseInrAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[,\s₹INR]/gi, "").trim();
  const lpaMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?\s*per\s*annum)/i);
  if (lpaMatch) {
    return Math.round(parseFloat(lpaMatch[1]) * 100000);
  }
  const num = parseInt(cleaned, 10);
  if (Number.isNaN(num) || num <= 0) return null;
  return num;
}

export function extractStructuredFields(text: string): {
  fields: ExtractedOfferFields;
  confidence: number;
} {
  const pick = (regex: RegExp): string | null => {
    const m = text.match(regex);
    return m && m[1] ? m[1].trim() : null;
  };

  const offerRef =
    pick(/(?:Offer\s*(?:Ref(?:erence)?|ID)|Reference\s*(?:No|ID))\s*[:#-]?\s*(OT-\d{4}-[A-Z0-9]+|[A-Z0-9-]{6,24})/i) ||
    pick(/\b(OT-\d{4}-[A-Z0-9]{4,12})\b/);

  const publicToken = pick(
    /(?:Verification\s*Token|Public\s*Token|\/verify\/)([a-f0-9]{24,64})/i
  );

  const candidateName = pick(
    /(?:Candidate\s*Name|Dear|Issued\s*To)\s*[:,-]?\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,3})/
  );

  const companyName = pick(
    /(?:Company|Organization|Employer|Issued\s*By)\s*[:,-]?\s*([A-Z][A-Za-z0-9\s&.,'-]{2,60}?)(?:\n|\r|$|\s{2,}|Website)/i
  );

  const jobTitle = pick(
    /(?:Role|Position|Job\s*Title|Designation)\s*[:,-]?\s*([A-Za-z0-9\s/&()-]{2,60}?)(?:\n|\r|$|\s{2,})/i
  );

  const issueDate = pick(
    /(?:Issue\s*Date|Date\s*of\s*Issue|Dated)\s*[:,-]?\s*([A-Za-z0-9,\-\/\s]{6,24}?)(?:\n|\r|$|\s{2,})/i
  );

  const joiningDate = pick(
    /(?:Joining\s*Date|Date\s*of\s*Joining|Start\s*Date)\s*[:,-]?\s*([A-Za-z0-9,\-\/\s]{6,24}?)(?:\n|\r|$|\s{2,})/i
  );

  const acceptanceDeadline = pick(
    /(?:Acceptance\s*Deadline|Valid\s*Until|Accept\s*By)\s*[:,-]?\s*([A-Za-z0-9,\-\/\s]{6,24}?)(?:\n|\r|$|\s{2,})/i
  );

  const ctcRaw = pick(
    /(?:Annual\s*(?:Recurring\s*)?CTC|Total\s*CTC|Cost\s*to\s*Company)\s*[:,-]?\s*((?:INR|Rs\.?|₹)?\s*[\d,]+(?:\.\d+)?(?:\s*LPA)?)/i
  );
  const fixedRaw = pick(
    /(?:Annual\s*Fixed(?:\s*Compensation)?|Fixed\s*(?:Salary|Pay|CTC))\s*[:,-]?\s*((?:INR|Rs\.?|₹)?\s*[\d,]+(?:\.\d+)?(?:\s*LPA)?)/i
  );
  const varRaw = pick(
    /(?:Annual\s*Variable(?:\s*Compensation)?|Variable\s*(?:Pay|Bonus))\s*[:,-]?\s*((?:INR|Rs\.?|₹)?\s*[\d,]+(?:\.\d+)?(?:\s*LPA)?)/i
  );
  const joiningBonusRaw = pick(
    /(?:Joining\s*Bonus|Sign-?on\s*Bonus)\s*[:,-]?\s*((?:INR|Rs\.?|₹)?\s*[\d,]+(?:\.\d+)?(?:\s*LPA)?)/i
  );

  const recruiterEmail =
    pick(/(?:Recruiter\s*Email|HR\s*Email|Recruiter)\s*[:,-]?\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i) ||
    (() => {
      const allEmails = Array.from(
        text.matchAll(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g)
      ).map((m) => m[1]);
      const candidateLine = pick(/Candidate\s*Email\s*[:,-]?\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
      return allEmails.find((e) => e !== candidateLine) ?? allEmails[0] ?? null;
    })();
  const recruiterName = pick(
    /(?:Recruiter|HR\s*(?:Manager|Lead|Representative)|Authorized\s*Signatory)\s*[:,-]?\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,3})/
  );
  const companyWebsite = pick(/(https?:\/\/[^\s)>"']+)/i);

  const fields: ExtractedOfferFields = {
    candidateName,
    companyName,
    jobTitle,
    offerRef,
    publicToken,
    issueDate,
    joiningDate,
    acceptanceDeadline,
    annualCtc: parseInrAmount(ctcRaw ?? undefined),
    fixedSalary: parseInrAmount(fixedRaw ?? undefined),
    variableCompensation: parseInrAmount(varRaw ?? undefined),
    joiningBonus: parseInrAmount(joiningBonusRaw ?? undefined),
    currency: "INR",
    recruiterName,
    recruiterEmail,
    companyWebsite,
  };

  const populatedCount = [
    fields.candidateName,
    fields.companyName,
    fields.jobTitle,
    fields.offerRef,
    fields.annualCtc,
    fields.fixedSalary,
    fields.recruiterEmail,
    fields.issueDate,
  ].filter((v) => v !== null && v !== undefined).length;

  const confidence = Math.min(100, Math.round((populatedCount / 8) * 100));
  return { fields, confidence };
}

export async function parseOfferDocument(
  buffer: Buffer,
  mimeType: string
): Promise<DocumentParseResult> {
  let rawText = "";
  let ocrUsed = false;
  let extractionMethod: "PDF_TEXT" | "OCR_TESSERACT" | "INCOMPLETE" = "INCOMPLETE";
  let errorMessage: string | undefined;

  if (mimeType === "application/pdf") {
    try {
      const uint8 = new Uint8Array(buffer);
      const result = await extractText(uint8, { mergePages: true });
      rawText = (result.text || "").trim();
      if (rawText.length >= 20) {
        extractionMethod = "PDF_TEXT";
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : "PDF text extraction failed.";
    }
  }

  if (mimeType.startsWith("image/")) {
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      const {
        data: { text },
      } = await worker.recognize(buffer);
      await worker.terminate();
      rawText = (text || "").trim();
      ocrUsed = true;
      if (rawText.length >= 15) {
        extractionMethod = "OCR_TESSERACT";
      }
    } catch (err) {
      errorMessage =
        err instanceof Error ? err.message : "OCR processing failed on image.";
    }
  }

  const normalizedText = normalizeDocumentText(rawText);
  const normalizedTextHash = sha256String(normalizedText || "empty");
  const { fields, confidence } = extractStructuredFields(rawText);

  if (rawText.length < 15) {
    extractionMethod = "INCOMPLETE";
  }

  return {
    rawText,
    normalizedText,
    normalizedTextHash,
    extractionMethod,
    extractionConfidence: confidence,
    ocrUsed,
    fields,
    errorMessage,
  };
}
