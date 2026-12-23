import { after, NextRequest, NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/email";
import { issuePasswordReset } from "@/lib/password-reset";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { getClientIp } from "@/lib/request-ip";

const STANDARD_RESPONSE = { message: "若該信箱已註冊，將收到重設信" };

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
  const emailPolicy = RATE_LIMITS.passwordResetRequestPerEmail;
  const ipPolicy = RATE_LIMITS.passwordResetRequestPerIp;
  const ip = getClientIp(req);
  const [emailAttempt, ipAttempt] = await Promise.all([
    checkRateLimit(
      `password_reset_request:${normalizedEmail}`,
      emailPolicy.limit,
      emailPolicy.windowSeconds
    ),
    checkRateLimit(
      `password_reset_request_ip:${ip}`,
      ipPolicy.limit,
      ipPolicy.windowSeconds
    ),
  ]);

  if (!emailAttempt.ok || !ipAttempt.ok) {
    const retryAfterSeconds = Math.max(
      emailAttempt.retryAfterSeconds,
      ipAttempt.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "請稍後再試" },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }

  // Lookup, token creation and sending run after the response, so response
  // time does not reveal whether the address has an account.
  const origin = req.nextUrl.origin;
  after(async () => {
    try {
      await issuePasswordReset(normalizedEmail, origin);
    } catch (error) {
      console.error("Password reset request failed", { error });
    }
  });

  return NextResponse.json(STANDARD_RESPONSE);
}
