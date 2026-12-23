import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { issueVerificationEmail } from "@/lib/email-verification";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userId = parseInt(session.user.id);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.emailAddress) {
    return NextResponse.json({ error: "此帳號沒有可驗證的電子信箱" }, { status: 400 });
  }
  if (user.emailVerifiedAt) {
    return NextResponse.json({ error: "此帳號已完成驗證" }, { status: 400 });
  }

  const { limit, windowSeconds } = RATE_LIMITS.verifyEmailResendPerUser;
  const attempt = await checkRateLimit(`verify_email_resend:${userId}`, limit, windowSeconds);
  if (!attempt.ok) {
    return NextResponse.json(
      { error: "請稍後再重新寄送" },
      { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } }
    );
  }

  await issueVerificationEmail(userId, user.emailAddress, req.nextUrl.origin);

  return NextResponse.json({ ok: true });
}
