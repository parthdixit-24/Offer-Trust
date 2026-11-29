import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { generateSecureToken, sha256Buffer } from "./crypto";
import { sanitizeFilename } from "./utils";

export const VAULT_MAX_FILE_BYTES =
  Number(process.env.VAULT_MAX_FILE_BYTES) || 26_214_400; // 25 MB

export const VAULT_ALLOWED_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".js",
  ".mjs",
  ".vbs",
  ".dll",
  ".msi",
  ".html",
  ".htm",
  ".svg",
]);

const DEV_VAULT_HEX_KEY =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

function getVaultKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY || DEV_VAULT_HEX_KEY;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptVaultBuffer(plain: Buffer): {
  encrypted: Buffer;
  ivBase64: string;
  tagBase64: string;
  keyId: string;
} {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encrypted,
    ivBase64: iv.toString("base64"),
    tagBase64: tag.toString("base64"),
    keyId: process.env.VAULT_KEY_ID || "ot-vault-aes256gcm-v1",
  };
}

export function decryptVaultBuffer(
  encrypted: Buffer,
  ivBase64: string,
  tagBase64: string
): Buffer {
  const key = getVaultKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivBase64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagBase64, "base64"));
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function validateVaultUpload(
  buf: Buffer,
  originalName: string,
  declaredMime: string
) {
  if (buf.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buf.length > VAULT_MAX_FILE_BYTES) {
    throw new Error("File exceeds the 25 MB maximum vault file size limit.");
  }

  const ext = path.extname(originalName).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new Error("Executable and active script/HTML files are blocked for security.");
  }

  // Reject MZ (PE executable) or ELF binaries regardless of extension
  if (
    (buf[0] === 0x4d && buf[1] === 0x5a) ||
    (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46)
  ) {
    throw new Error("Binary executable signature detected and rejected.");
  }

  // Check magic bytes for PDF/PNG/JPEG
  let detectedMime = declaredMime || "application/octet-stream";
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    detectedMime = "application/pdf";
  } else if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    detectedMime = "image/png";
  } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    detectedMime = "image/jpeg";
  } else if (ext === ".docx" && buf[0] === 0x50 && buf[1] === 0x4b) {
    detectedMime =
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  } else if (ext === ".txt") {
    detectedMime = "text/plain";
  } else if (ext === ".csv") {
    detectedMime = "text/csv";
  }

  if (!VAULT_ALLOWED_MIMES.has(detectedMime)) {
    throw new Error(
      "Unsupported file type. Allowed formats: PDF, PNG, JPEG, DOCX, TXT, CSV."
    );
  }

  return { detectedMime, sha256Hash: sha256Buffer(buf) };
}

function getS3Client(): S3Client | null {
  if (process.env.STORAGE_BACKEND !== "s3") return null;
  if (!process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
    throw new Error("S3 storage backend selected without credentials.");
  }
  return new S3Client({
    region: process.env.S3_REGION || "ap-south-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });
}

function getLocalVaultDir(): string {
  const dir = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.VAULT_STORAGE_DIR || "./storage/vault"
  );
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function putEncryptedVaultObject(
  plainBuffer: Buffer,
  originalName: string
): Promise<{
  storedKey: string;
  storageBackend: "local" | "s3";
  ivBase64: string;
  tagBase64: string;
  keyId: string;
}> {
  const { encrypted, ivBase64, tagBase64, keyId } =
    encryptVaultBuffer(plainBuffer);
  const safeBase = sanitizeFilename(path.parse(originalName).name) || "file";
  const storedKey = `${Date.now()}-${generateSecureToken(12)}-${safeBase}.enc`;

  const s3 = getS3Client();
  if (s3) {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET || "offertrust-vault",
        Key: storedKey,
        Body: encrypted,
        ContentType: "application/octet-stream",
      })
    );
    return { storedKey, storageBackend: "s3", ivBase64, tagBase64, keyId };
  }

  const root = getLocalVaultDir();
  const fullPath = path.join(/*turbopackIgnore: true*/ root, path.basename(storedKey));
  fs.writeFileSync(fullPath, encrypted, { mode: 0o600 });
  return { storedKey, storageBackend: "local", ivBase64, tagBase64, keyId };
}

export async function getDecryptedVaultObject(params: {
  storedKey: string;
  storageBackend: string;
  ivBase64: string | null;
  tagBase64: string | null;
}): Promise<Buffer> {
  let encryptedBuf: Buffer;

  if (params.storageBackend === "s3") {
    const s3 = getS3Client();
    if (!s3) throw new Error("S3 client unavailable.");
    const resp = await s3.send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET || "offertrust-vault",
        Key: params.storedKey,
      })
    );
    const bytes = await resp.Body?.transformToByteArray();
    if (!bytes) throw new Error("Empty object returned from S3.");
    encryptedBuf = Buffer.from(bytes);
  } else {
    const root = getLocalVaultDir();
    const resolved = path.resolve(
      /*turbopackIgnore: true*/ root,
      path.basename(params.storedKey)
    );
    if (!resolved.startsWith(root) || !fs.existsSync(resolved)) {
      throw new Error("Vault file not found on disk.");
    }
    encryptedBuf = fs.readFileSync(resolved);
  }

  if (params.ivBase64 && params.tagBase64) {
    return decryptVaultBuffer(encryptedBuf, params.ivBase64, params.tagBase64);
  }
  return encryptedBuf;
}

export async function deleteVaultObject(
  storedKey: string,
  storageBackend: string
): Promise<void> {
  if (storageBackend === "s3") {
    const s3 = getS3Client();
    if (s3) {
      await s3.send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET || "offertrust-vault",
          Key: storedKey,
        })
      );
    }
    return;
  }
  const root = getLocalVaultDir();
  const resolved = path.resolve(
    /*turbopackIgnore: true*/ root,
    path.basename(storedKey)
  );
  if (resolved.startsWith(root) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}
