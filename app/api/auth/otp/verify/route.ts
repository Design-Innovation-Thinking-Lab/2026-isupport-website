import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";

// This route just validates the OTP exists — actual sign-in is done client-side
// via signIn("phone", { phone, code }) which calls the Credentials provider.
// Kept as a lightweight pre-check to give the user a fast inline error.
export async function POST(req: NextRequest) {
  const { phone, code } = await req.json();
  if (!phone || !code) {
    return NextResponse.json({ error: "缺少參數" }, { status: 400 });
  }

  const { limit, windowSeconds } = RATE_LIMITS.otpVerifyPerPhone;
  const attempt = await checkRateLimit(`otp_verify:${phone}`, limit, windowSeconds);
  if (!attempt.ok) {
    return NextResponse.json(
      { error: "嘗試次數過多，請稍後再試" },
      { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } }
    );
  }

  const otp = await db.otpCode.findFirst({
    where: {
      phoneNumber: phone,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  const valid = otp ? await bcrypt.compare(code, otp.code) : false;
  if (!valid) {
    return NextResponse.json({ error: "驗證碼錯誤或已過期" }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
