import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { sendPasswordResetEmail } from "@/lib/mailer";

const TOKEN_TTL_MS = 60 * 60 * 1000;

function digest(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function issuePasswordReset(rawEmail: string, baseUrl: string) {
  const email = normalizeEmail(rawEmail);
  const user = await db.user.findUnique({ where: { emailAddress: email } });
  if (!user?.passwordDigest) return;

  const token = crypto.randomBytes(32).toString("hex");
  await db.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenDigest: digest(token),
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  });

  const resetUrl = new URL(`/reset-password/${token}`, baseUrl).toString();
  try {
    await sendPasswordResetEmail(email, resetUrl);
  } catch {
    console.error("Password reset email delivery failed", { userId: user.id });
  }
}

export async function peekPasswordResetToken(token: string) {
  const record = await db.passwordResetToken.findFirst({
    where: { tokenDigest: digest(token) },
    select: { usedAt: true, expiresAt: true },
  });

  if (!record) return { status: "invalid" as const };
  if (record.usedAt) return { status: "used" as const };
  if (record.expiresAt < new Date()) return { status: "expired" as const };
  return { status: "valid" as const };
}

export async function completePasswordReset(token: string, newPassword: string) {
  const record = await db.passwordResetToken.findFirst({
    where: { tokenDigest: digest(token) },
    include: { user: { select: { emailVerifiedAt: true } } },
  });

  if (!record) return { status: "invalid" as const };
  if (record.usedAt) return { status: "used" as const };
  if (record.expiresAt < new Date()) return { status: "expired" as const };
  if (typeof newPassword !== "string" || newPassword.length < 8) {
    return { status: "invalid_password" as const };
  }

  const passwordDigest = await bcrypt.hash(newPassword, 12);
  const completedAt = new Date();

  // Claim the token conditionally rather than trusting the `usedAt` check
  // above: two requests carrying the same link can both pass that check
  // before either writes. Only the update that still sees `usedAt: null`
  // counts, so the second one sets no password.
  const claimed = await db.$transaction(async (tx) => {
    const claim = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: completedAt },
    });

    if (claim.count === 0) return false;

    await tx.user.update({
      where: { id: record.userId },
      data: {
        passwordDigest,
        ...(record.user.emailVerifiedAt === null
          ? { emailVerifiedAt: completedAt }
          : {}),
      },
    });

    return true;
  });

  if (!claimed) return { status: "used" as const };

  return { status: "success" as const };
}
