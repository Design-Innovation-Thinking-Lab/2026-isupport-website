import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { normalizeEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { requestSetPassword } from "@/lib/set-password";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return fail("請先登入", 401);
  const userId = parseInt(session.user.id);

  const body: unknown = await req.json().catch(() => null);
  const rawEmail =
    typeof body === "object" && body !== null && "email" in body ? body.email : undefined;
  const email = typeof rawEmail === "string" ? normalizeEmail(rawEmail) : "";
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return fail("請輸入正確的電子信箱", 400);
  }

  const userPolicy = RATE_LIMITS.setPasswordPerUser;
  const emailPolicy = RATE_LIMITS.setPasswordPerEmail;
  const [userAttempt, emailAttempt] = await Promise.all([
    checkRateLimit(`set_password_user:${userId}`, userPolicy.limit, userPolicy.windowSeconds),
    checkRateLimit(`set_password_email:${email}`, emailPolicy.limit, emailPolicy.windowSeconds),
  ]);
  if (!userAttempt.ok || !emailAttempt.ok) {
    const retryAfter = Math.max(userAttempt.retryAfterSeconds, emailAttempt.retryAfterSeconds);
    return NextResponse.json(
      { error: "嘗試次數過多，請稍後再試" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const result = await requestSetPassword(userId, email, req.nextUrl.origin);
  switch (result.status) {
    case "no_user":
      return fail("請先登入", 401);
    case "has_password":
      return fail("這個帳號已經有密碼了", 409);
    case "different_email":
      return fail("請使用這個帳號原本的電子信箱", 409);
    case "email_taken":
      return fail("這個電子信箱已經被其他帳號使用", 409);
    case "send_failed":
      return fail("驗證信沒有寄出，請稍後再試", 502);
    case "sent":
      return NextResponse.json({ ok: true });
  }
}
