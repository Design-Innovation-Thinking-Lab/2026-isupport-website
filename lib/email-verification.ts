import crypto from "crypto";
import { db } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/mailer";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

// The raw token is only ever held in memory and the URL sent to the user —
// only its SHA-256 digest is persisted, so a database leak can't be replayed.
function digest(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Resolves to whether the email was handed to the provider, so callers can
// tell the user when it was not.
export async function issueVerificationEmail(
  userId: number,
  email: string,
  baseUrl: string
): Promise<boolean> {
  const token = crypto.randomBytes(32).toString("hex");

  await db.emailVerificationToken.create({
    data: {
      userId,
      tokenDigest: digest(token),
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  });

  const verifyUrl = new URL(`/api/auth/verify-email/${token}`, baseUrl).toString();
  return sendVerificationEmail(email, verifyUrl);
}

export async function consumeVerificationToken(token: string) {
  const record = await db.emailVerificationToken.findFirst({
    where: { tokenDigest: digest(token) },
  });

  if (!record) return { status: "invalid" as const };
  if (record.usedAt) return { status: "used" as const };
  if (record.expiresAt < new Date()) return { status: "expired" as const };

  await db.$transaction([
    db.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    db.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);

  return { status: "verified" as const };
}
