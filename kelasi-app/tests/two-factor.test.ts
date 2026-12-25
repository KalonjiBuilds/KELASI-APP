import assert from "node:assert/strict";
import test from "node:test";
import { appSessionSecret } from "../lib/app-session-secret";
import { decryptTwoFactorSecret, encryptTwoFactorSecret } from "../lib/two-factor-secret";
import { totpCode, verifyTotp } from "../lib/totp";

test("TOTP matches the SHA-1 reference vector and rejects code reuse", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const timestamp = 59_000;
  const code = totpCode(secret, timestamp);

  assert.equal(code, "287082");
  assert.equal(verifyTotp(secret, code, timestamp), 1);
  assert.equal(verifyTotp(secret, code, timestamp, 1), null);
  assert.equal(verifyTotp(secret, "invalid", timestamp), null);
});

test("production never falls back to a known session secret", () => {
  const previousEnvironment = process.env.NODE_ENV;
  const previousSecret = process.env.APP_SESSION_SECRET;
  Reflect.set(process.env, "NODE_ENV", "production");
  Reflect.deleteProperty(process.env, "APP_SESSION_SECRET");
  try {
    assert.throws(appSessionSecret, /APP_SESSION_SECRET is required in production/);
  } finally {
    if (previousEnvironment === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", previousEnvironment);
    if (previousSecret === undefined) Reflect.deleteProperty(process.env, "APP_SESSION_SECRET");
    else Reflect.set(process.env, "APP_SESSION_SECRET", previousSecret);
  }
});

test("two-factor secrets decrypt correctly and reject tampering", () => {
  const encrypted = encryptTwoFactorSecret("private-totp-secret");

  assert.equal(decryptTwoFactorSecret(encrypted), "private-totp-secret");
  const [version, iv = "", tag, ciphertext] = encrypted.split(".");
  const changedIv = `${iv[0] === "A" ? "B" : "A"}${iv.slice(1)}`;
  const tampered = `${version}.${changedIv}.${tag}.${ciphertext}`;
  assert.throws(() => decryptTwoFactorSecret(tampered));
  assert.throws(() => decryptTwoFactorSecret("not-an-encrypted-secret"));
});
