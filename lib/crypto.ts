import crypto from "crypto";
import fs from "fs";
import path from "path";

const DEV_FALLBACK_HEX_KEY =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY || DEV_FALLBACK_HEX_KEY;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function sha256Buffer(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

export function sha256String(str: string): string {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateOfferRef(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `OT-${year}-${suffix}`;
}

export function generateCaseNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FC-${year}-${suffix}`;
}

export function generateRegistryCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `OTR-${year}-${suffix}`;
}

export function encryptJson<T>(data: T): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = JSON.stringify(data);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    iv: iv.toString("base64"),
    tag: authTag.toString("base64"),
    data: encrypted.toString("base64"),
  });
}

export function decryptJson<T>(payload: string): T {
  const parsed = JSON.parse(payload) as {
    v: number;
    iv: string;
    tag: string;
    data: string;
  };
  const key = getEncryptionKey();
  const iv = Buffer.from(parsed.iv, "base64");
  const tag = Buffer.from(parsed.tag, "base64");
  const encrypted = Buffer.from(parsed.data, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString("utf8")) as T;
}

export interface SigningKeypair {
  keyId: string;
  privateKeyPem: string;
  publicKeyPem: string;
}

export function getOrCreateSigningKeypair(): SigningKeypair {
  const keyId = process.env.SIGNING_KEY_ID || "ot-ed25519-v1";
  const envPriv = process.env.SIGNING_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const envPub = process.env.SIGNING_PUBLIC_KEY?.replace(/\\n/g, "\n");

  if (envPriv && envPub) {
    return { keyId, privateKeyPem: envPriv, publicKeyPem: envPub };
  }

  const keysDir = path.join(process.cwd(), ".keys");
  const privPath = path.join(keysDir, "ed25519-private.pem");
  const pubPath = path.join(keysDir, "ed25519-public.pem");

  if (fs.existsSync(privPath) && fs.existsSync(pubPath)) {
    return {
      keyId,
      privateKeyPem: fs.readFileSync(privPath, "utf8"),
      publicKeyPem: fs.readFileSync(pubPath, "utf8"),
    };
  }

  fs.mkdirSync(keysDir, { recursive: true });
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  fs.writeFileSync(privPath, privateKey, { mode: 0o600 });
  fs.writeFileSync(pubPath, publicKey, { mode: 0o644 });

  return { keyId, privateKeyPem: privateKey, publicKeyPem: publicKey };
}

export function signCanonicalPayload(canonicalJson: string): {
  keyId: string;
  payloadHash: string;
  signature: string;
  publicKeyPem: string;
} {
  const { keyId, privateKeyPem, publicKeyPem } = getOrCreateSigningKeypair();
  const payloadHash = sha256String(canonicalJson);
  const sig = crypto.sign(null, Buffer.from(canonicalJson, "utf8"), privateKeyPem);
  return {
    keyId,
    payloadHash,
    signature: sig.toString("base64"),
    publicKeyPem,
  };
}

export function verifyCanonicalSignature(
  canonicalJson: string,
  signatureBase64: string,
  publicKeyPem: string
): boolean {
  try {
    return crypto.verify(
      null,
      Buffer.from(canonicalJson, "utf8"),
      publicKeyPem,
      Buffer.from(signatureBase64, "base64")
    );
  } catch {
    return false;
  }
}
