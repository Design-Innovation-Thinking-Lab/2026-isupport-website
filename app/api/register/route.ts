import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit-policies";
import { getClientIp } from "@/lib/request-ip";
import { issueVerificationEmail } from "@/lib/email-verification";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { email, password, phone, otp, userType, caregiverType } = body;

  // Phone OTP registration
  if (phone) {
    if (!otp) return NextResponse.json({ error: "請輸入驗證碼" }, { status: 400 });

    const { limit, windowSeconds } = RATE_LIMITS.otpVerifyPerPhone;
    const attempt = await checkRateLimit(`otp_verify:${phone}`, limit, windowSeconds);
    if (!attempt.ok) {
      return NextResponse.json(
        { error: "嘗試次數過多，請稍後再試" },
        { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } }
      );
    }

    const otpRecord = await db.otpCode.findFirst({
      where: {
        phoneNumber: phone,
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
    const otpValid = otpRecord ? await bcrypt.compare(otp, otpRecord.code) : false;
    if (!otpRecord || !otpValid) {
      return NextResponse.json({ error: "驗證碼錯誤或已過期" }, { status: 401 });
    }

    await db.otpCode.update({ where: { id: otpRecord.id }, data: { used: true } });

    const existing = await db.user.findUnique({ where: { phoneNumber: phone } });
    if (existing) {
      // Account already exists — just update userType/caregiverType if provided
      await db.user.update({
        where: { phoneNumber: phone },
        data: {
          userType: userType ?? existing.userType,
          caregiverType: caregiverType ?? existing.caregiverType,
        },
      });
    } else {
      await db.user.create({
        data: {
          phoneNumber: phone,
          userType: userType ?? null,
          caregiverType: caregiverType ?? null,
        },
      });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  }

  // Email/password registration
  if (!email || !password || typeof email !== "string") {
    return NextResponse.json({ error: "電子信箱和密碼為必填欄位" }, { status: 400 });
  }
  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "密碼至少需要 8 個字元" }, { status: 400 });
  }

  const ip = getClientIp(req);
  const { limit, windowSeconds } = RATE_LIMITS.registerPerIp;
  const ipAttempt = await checkRateLimit(`register_ip:${ip}`, limit, windowSeconds);
  if (!ipAttempt.ok) {
    return NextResponse.json(
      { error: "請求過於頻繁，請稍後再試" },
      { status: 429, headers: { "Retry-After": String(ipAttempt.retryAfterSeconds) } }
    );
  }

  // Stored and looked up in one canonical form so a different letter case
  // cannot create a second account for the same mailbox.
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return NextResponse.json({ error: "電子信箱和密碼為必填欄位" }, { status: 400 });
  }

  const existing = await db.user.findUnique({ where: { emailAddress: normalizedEmail } });
  if (existing) {
    return NextResponse.json({ error: "此電子信箱已被使用" }, { status: 422 });
  }

  const passwordDigest = await bcrypt.hash(password, 12);
  const user = await db.user.create({
    data: {
      emailAddress: normalizedEmail,
      passwordDigest,
      userType: userType ?? null,
      caregiverType: caregiverType ?? null,
    },
  });

  // Registration succeeds even when the email could not be sent; the page
  // uses `emailSent` to tell the user and offer a resend.
  let emailSent = false;
  try {
    emailSent = await issueVerificationEmail(user.id, normalizedEmail, req.nextUrl.origin);
  } catch (error) {
    console.error("Verification email issue failed after registration", {
      userId: user.id,
      error,
    });
  }

  return NextResponse.json({ ok: true, emailSent }, { status: 201 });
}
