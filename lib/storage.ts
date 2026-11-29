import fs from "fs";
import path from "path";
import { generateSecureToken, sha256Buffer } from "./crypto";
import { sanitizeFilename } from "./utils";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);

export function getStorageRoot(kind: "uploads" | "evidence" | "generated"): string {
  const envMap = {
    uploads: process.env.UPLOAD_STORAGE_DIR || "./storage/uploads",
    evidence: process.env.EVIDENCE_STORAGE_DIR || "./storage/evidence",
    generated: process.env.GENERATED_OFFER_DIR || "./storage/generated",
  };
  const resolved = path.resolve(/*turbopackIgnore: true*/ process.cwd(), envMap[kind]);
  fs.mkdirSync(resolved, { recursive: true });
  return resolved;
}

export function detectFileSignature(buf: Buffer): "application/pdf" | "image/png" | "image/jpeg" | null {
  if (buf.length < 4) return null;
  // %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  return null;
}

export function validateAndStoreFile(params: {
  buffer: Buffer;
  originalName: string;
  declaredMime: string;
  kind: "uploads" | "evidence" | "generated";
}): {
  storedFilename: string;
  storagePath: string;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
} {
  const { buffer, originalName, declaredMime, kind } = params;

  if (buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 10 MB maximum upload limit.");
  }

  const detectedMime = detectFileSignature(buffer);
  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    throw new Error(
      "Unsupported or invalid file signature. Only valid PDF, PNG, and JPEG files are accepted."
    );
  }

  if (declaredMime && !ALLOWED_MIME_TYPES.has(declaredMime)) {
    throw new Error("Unsupported declared MIME type.");
  }

  const ext =
    detectedMime === "application/pdf"
      ? ".pdf"
      : detectedMime === "image/png"
      ? ".png"
      : ".jpg";

  const safeBase = sanitizeFilename(path.parse(originalName).name) || "document";
  const storedFilename = `${Date.now()}-${generateSecureToken(12)}-${safeBase}${ext}`;
  const root = getStorageRoot(kind);
  const storagePath = path.join(/*turbopackIgnore: true*/ root, path.basename(storedFilename));

  fs.writeFileSync(storagePath, buffer, { mode: 0o600 });

  return {
    storedFilename,
    storagePath,
    mimeType: detectedMime,
    fileSize: buffer.length,
    sha256Hash: sha256Buffer(buffer),
  };
}

export function readStoredFile(storagePath: string): Buffer {
  const resolved = path.resolve(storagePath);
  const storageBase = path.resolve(process.cwd(), "storage");
  if (!resolved.startsWith(storageBase)) {
    throw new Error("Access denied: invalid storage path.");
  }
  if (!fs.existsSync(resolved)) {
    throw new Error("Stored file not found.");
  }
  return fs.readFileSync(resolved);
}
