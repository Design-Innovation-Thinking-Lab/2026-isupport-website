import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { getClientIp } from "@/lib/request-ip";

export async function POST(req: NextRequest) {
  const { phone } = await req.json();
  if (!phone || !/^09\d{8}$/.test(phone)) {
    return NextResponse.json({ error: "請輸入有效的台灣手機號碼" }, { status: 400 });
  }

  const ip = getClientIp(req);
  const perPhone = RATE_LIMITS.otpSendPerPhone;
  const perPhoneDaily = RATE_LIMITS.otpSendPerPhoneDaily;
  const perIp = RATE_LIMITS.otpSendPerIp;

  const [phoneLimit, phoneDailyLimit, ipLimit] = await Promise.all([
    checkRateLimit(`otp_send:${phone}`, perPhone.limit, perPhone.windowSeconds),
    checkRateLimit(`otp_send_daily:${phone}`, perPhoneDaily.limit, perPhoneDaily.windowSeconds),
    checkRateLimit(`otp_send_ip:${ip}`, perIp.limit, perIp.windowSeconds),
  ]);

  const blocked = [phoneLimit, phoneDailyLimit, ipLimit].find((r) => !r.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "請求過於頻繁，請稍後再試" },
      { status: 429, headers: { "Retry-After": String(blocked.retryAfterSeconds) } }
    );
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeDigest = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  if (process.env.NODE_ENV === "production") {
    const twilio = (await import("twilio")).default;
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    try {
      await client.messages.create({
        body: `您的 TW iSupport 驗證碼：${code}，5 分鐘內有效`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: `+886${phone.slice(1)}`,
      });
    } catch {
      return NextResponse.json({ error: "簡訊發送失敗，請稍後再試" }, { status: 500 });
    }
  } else {
    console.log(`\n📱 OTP for ${phone}: ${code} (expires in 5 min)\n`);
  }

  // Invalidate any still-active codes for this phone so at most one is valid at a time.
  await db.otpCode.updateMany({
    where: { phoneNumber: phone, used: false },
    data: { used: true },
  });
  await db.otpCode.create({ data: { phoneNumber: phone, code: codeDigest, expiresAt } });

  return NextResponse.json({ ok: true });
}
