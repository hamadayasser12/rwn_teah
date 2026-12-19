import crypto from "crypto";
import prisma from "@/lib/prisma";

/**
 * Server signing secret for sessions and upload tokens.
 *
 * - If SESSION_SECRET (>= 32 chars) is set in the environment, it is used.
 * - Otherwise a strong random secret is generated ONCE and stored in the
 *   `system_settings` table, so the app works on Vercel without typing any
 *   secret manually. It never leaves the server.
 *
 * Race-safe: concurrent cold starts all converge on the first stored value.
 */

const SECRET_KEY = "session_secret";
let cachedSecret: Uint8Array | null = null;

export async function getServerSecret(): Promise<Uint8Array> {
  if (cachedSecret) return cachedSecret;

  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    cachedSecret = new TextEncoder().encode(envSecret);
    return cachedSecret;
  }

  let row = await prisma.systemSetting.findUnique({ where: { key: SECRET_KEY } });
  if (!row) {
    await prisma.systemSetting.createMany({
      data: [{ key: SECRET_KEY, value: crypto.randomBytes(48).toString("base64url") }],
      skipDuplicates: true,
    });
    row = await prisma.systemSetting.findUnique({ where: { key: SECRET_KEY } });
  }

  if (!row) {
    throw new Error("Failed to initialize server secret");
  }

  cachedSecret = new TextEncoder().encode(row.value);
  return cachedSecret;
}

/** HMAC token that lets an anonymous registrant attach/delete only the file they just uploaded. */
export async function signUploadToken(fileId: string): Promise<string> {
  const secret = await getServerSecret();
  return crypto.createHmac("sha256", secret).update(`upload:${fileId}`).digest("hex");
}

export async function verifyUploadToken(
  fileId: string,
  token: string | null | undefined
): Promise<boolean> {
  if (!token) return false;
  const expected = await signUploadToken(fileId);
  if (expected.length !== token.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}
