// Server-only. AES-256-GCM helpers for wellbeing log notes.
// Key source: env WELLBEING_ENCRYPTION_KEY. Accepts 64-char hex,
// base64 (44 chars), or any string >=32 chars (derived via SHA-256).
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";

function loadKey(): Buffer {
  const raw = process.env.WELLBEING_ENCRYPTION_KEY;
  if (!raw) throw new Error("WELLBEING_ENCRYPTION_KEY is not configured");
  // Try hex
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  // Try base64 of 32 bytes
  try {
    const b = Buffer.from(raw, "base64");
    if (b.length === 32) return b;
  } catch { /* ignore */ }
  // Fallback: derive 32 bytes via SHA-256
  return createHash("sha256").update(raw).digest();
}

export type EncryptedPayload = { ciphertext: string; iv: string; auth_tag: string };

export function encryptNote(plaintext: string): EncryptedPayload {
  const key = loadKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: enc.toString("base64"),
    iv: iv.toString("base64"),
    auth_tag: tag.toString("base64"),
  };
}

export function decryptNote(p: EncryptedPayload): string {
  const key = loadKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(p.iv, "base64"));
  decipher.setAuthTag(Buffer.from(p.auth_tag, "base64"));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(p.ciphertext, "base64")),
    decipher.final(),
  ]);
  return dec.toString("utf8");
}
