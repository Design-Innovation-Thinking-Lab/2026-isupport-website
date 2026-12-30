import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { sendSetPasswordEmail } from "@/lib/mailer";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const TOKEN_PURPOSE = "set-password:v1";
const MIN_PASSWORD_LENGTH = 8;

// Lets a signed-in account that has no password (created through LINE) add an
// email address and a password.
//
// The link carries a signed token instead of a database row: the address must
// not be written to the account before its owner opens the link, and the
// existing token tables have no column for a pending address. The token needs
// no "used" flag, because it only works while the account has no password.
type TokenPayload = { userId: number; email: string; expiresAt: number };

function sign(body: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return crypto.createHmac("sha256", secret).update(`${TOKEN_PURPOSE}.${body}`).digest();
}

export function createSetPasswordToken(userId: number, email: string, now = Date.now()) {
  const payload: TokenPayload = { userId, email, expiresAt: now + TOKEN_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body).toString("base64url")}`;
}

function readToken(token: string): TokenPayload | null {
  const [body, signature, ...rest] = token.split(".");
  if (!body || !signature || rest.length > 0) return null;

  const expected = sign(body);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;

  return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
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
export async function requestSetPassword(userId: number, rawEmail: string, baseUrl: string) {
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

  const owner = await db.user.findUnique({ where: { emailAddress: email }, select: { id: true } });
  if (owner && owner.id !== userId) return { status: "email_taken" as const };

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
    // Someone else registered the address after the link was sent.
    if (isUniqueViolation(error)) return { status: "email_taken" as const };
    throw error;
  }
}
