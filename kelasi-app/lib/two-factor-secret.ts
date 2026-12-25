import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { appSessionSecret } from "./app-session-secret";

function encryptionKey() {
  return createHash("sha256")
    .update(appSessionSecret())
    .digest();
}

export function encryptTwoFactorSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptTwoFactorSecret(value: string) {
  const [version, ivValue, tagValue, ciphertextValue, ...rest] = value.split(".");
  if (version !== "v1" || !ivValue || !tagValue || !ciphertextValue || rest.length) {
    throw new Error("Invalid encrypted two-factor secret.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivValue, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
