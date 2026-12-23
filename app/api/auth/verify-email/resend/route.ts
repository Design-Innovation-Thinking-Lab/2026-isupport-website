import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { issueVerificationEmail } from "@/lib/email-verification";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { getClientIp } from "@/lib/request-ip";

// Same body for every outcome below the rate limits (including a failed send),
// so the response never reveals whether the address has an account.
const STANDARD_RESPONSE = {
  message: "如果這個信箱已註冊但還沒驗證，我們已重寄驗證信。",
};

// Public: used by people who cannot sign in yet (registration screen, login
// page, expired verification link), so it takes an address instead of a session.
export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  const email =
    typeof body === "object" && body !== null && "email" in body
      ? (body as { email?: unknown }).email
      : undefined;

  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "請提供電子信箱" }, { status: 400 });
  }

  const normalizedEmail = normalizeEmail(email);
  const emailPolicy = RATE_LIMITS.verifyEmailResendPerEmail;
  const ipPolicy = RATE_LIMITS.verifyEmailResendPerIp;
  const ip = getClientIp(req);
  const [emailAttempt, ipAttempt] = await Promise.all([
    checkRateLimit(
      `verify_email_resend_email:${normalizedEmail}`,
      emailPolicy.limit,
      emailPolicy.windowSeconds
    ),
    checkRateLimit(`verify_email_resend_ip:${ip}`, ipPolicy.limit, ipPolicy.windowSeconds),
  ]);

  if (!emailAttempt.ok || !ipAttempt.ok) {
    const retryAfterSeconds = Math.max(
      emailAttempt.retryAfterSeconds,
      ipAttempt.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "請稍後再試" },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }

  // Lookup and send run after the response, so response time does not reveal
  // whether the address has an account.
  const origin = req.nextUrl.origin;
  after(async () => {
    const user = await db.user.findUnique({ where: { emailAddress: normalizedEmail } });
    if (user?.passwordDigest && user.emailAddress && !user.emailVerifiedAt) {
      try {
        const sent = await issueVerificationEmail(user.id, user.emailAddress, origin);
        if (!sent) {
          console.error("Verification email resend was not sent", { userId: user.id });
        }
      } catch (error) {
        console.error("Verification email resend failed", { userId: user.id, error });
      }
    }
  });

  return NextResponse.json(STANDARD_RESPONSE);
}
