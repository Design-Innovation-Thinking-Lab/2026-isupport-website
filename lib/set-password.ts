import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { sendSetPasswordEmail } from "@/lib/mailer";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const TOKEN_PURPOSE = "set-password:v1";
const MIN_PASSWORD_LENGTH = 8;
const IV_BYTES = 12;
const TAG_BYTES = 16;

// Lets a signed-in account that has no password (created through LINE) add an
// email address and a password.
//
// The link carries an encrypted token instead of a database row: the address
// must not be written to the account before its owner opens the link, and the
// existing token tables have no column for a pending address. It is encrypted,
// not only signed, because page addresses reach Google Analytics and server
// logs. The token needs no "used" flag: it only works while the account has no
// password.
type TokenPayload = { userId: number; email: string; expiresAt: number };

function encryptionKey() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return Buffer.from(crypto.hkdfSync("sha256", secret, "", TOKEN_PURPOSE, 32));
}

export function createSetPasswordToken(userId: number, email: string, now = Date.now()) {
  const payload: TokenPayload = { userId, email, expiresAt: now + TOKEN_TTL_MS };
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function readToken(token: string): TokenPayload | null {
  const raw = Buffer.from(token, "base64url");
  if (raw.length <= IV_BYTES + TAG_BYTES) return null;

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    raw.subarray(0, IV_BYTES),
    { authTagLength: TAG_BYTES }
  );
  decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  try {
    const body = raw.subarray(IV_BYTES + TAG_BYTES);
    const json = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    return JSON.parse(json) as TokenPayload;
  } catch {
    // Edited, or made with another secret.
    return null;
  }
}

// The site address comes from server settings: the request's own origin is taken
// from headers the sender controls, and this link goes out by email.
function siteUrl(): string | null {
  const value = process.env.NEXTAUTH_URL || process.env.AUTH_URL;
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

// Ignores letter case, because older rows may hold mixed-case addresses and the
// database unique index is case-sensitive. The insensitive match can treat "_"
// and "%" as wildcards, so its results are compared again here.
async function isEmailUsedByAnother(email: string, userId: number) {
  const candidates = await db.user.findMany({
    where: { id: { not: userId }, emailAddress: { equals: email, mode: "insensitive" } },
    select: { emailAddress: true },
  });
  return candidates.some((c) => c.emailAddress !== null && normalizeEmail(c.emailAddress) === email);
}

export type SetPasswordLinkStatus =
  | "valid"
  | "invalid"
  | "expired"
  | "wrong_account"
  | "has_password";

// The link only works for the account that asked for it: whoever receives a
// mistyped address, or is sent a link by someone else, cannot act on it.
export async function checkSetPasswordLink(
  token: string,
  userId: number
): Promise<{ status: "valid"; email: string } | { status: Exclude<SetPasswordLinkStatus, "valid"> }> {
  const payload = readToken(token);
  if (!payload) return { status: "invalid" };
  if (payload.userId !== userId) return { status: "wrong_account" };
  if (payload.expiresAt < Date.now()) return { status: "expired" };

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { passwordDigest: true, emailAddress: true },
  });
  if (!user) return { status: "invalid" };
  if (user.passwordDigest) return { status: "has_password" };
  if (user.emailAddress && normalizeEmail(user.emailAddress) !== payload.email) {
    return { status: "invalid" };
  }
  return { status: "valid", email: payload.email };
}

// Always sends a link, even when email_verified_at is set: accounts created
// through LINE get that timestamp without anyone having opened a link.
export async function requestSetPassword(userId: number, rawEmail: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { passwordDigest: true, emailAddress: true },
  });
  if (!user) return { status: "no_user" as const };
  if (user.passwordDigest) return { status: "has_password" as const };

  const email = normalizeEmail(rawEmail);
  // This flow adds an address; it does not replace one the account already has.
  if (user.emailAddress && normalizeEmail(user.emailAddress) !== email) {
    return { status: "different_email" as const };
  }

  if (await isEmailUsedByAnother(email, userId)) return { status: "email_taken" as const };

  const baseUrl = siteUrl();
  if (!baseUrl) {
    console.error("NEXTAUTH_URL 或 AUTH_URL 未設定，無法寄送設定密碼信");
    return { status: "send_failed" as const };
  }

  const url = new URL(`/set-password/${createSetPasswordToken(userId, email)}`, baseUrl).toString();
  const sent = await sendSetPasswordEmail(email, url);
  return { status: sent ? ("sent" as const) : ("send_failed" as const) };
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function completeSetPassword(token: string, userId: number, password: string) {
  const link = await checkSetPasswordLink(token, userId);
  if (link.status !== "valid") return { status: link.status };
  if (password.length < MIN_PASSWORD_LENGTH) return { status: "invalid_password" as const };

  const passwordDigest = await bcrypt.hash(password, 12);
  // Checked again just before writing: the link may have been sent an hour ago.
  if (await isEmailUsedByAnother(link.email, userId)) return { status: "email_taken" as const };
  try {
    // Conditional on the account still having no password and no other address,
    // so two submissions of the same link cannot both succeed.
    const updated = await db.user.updateMany({
      where: {
        id: userId,
        passwordDigest: null,
        OR: [
          { emailAddress: null },
          { emailAddress: { equals: link.email, mode: "insensitive" } },
        ],
      },
      data: { emailAddress: link.email, emailVerifiedAt: new Date(), passwordDigest },
    });
    return { status: updated.count === 1 ? ("success" as const) : ("has_password" as const) };
  } catch (error) {
    // Someone else registered the address between the check above and the write.
    if (isUniqueViolation(error)) return { status: "email_taken" as const };
    throw error;
  }
}
