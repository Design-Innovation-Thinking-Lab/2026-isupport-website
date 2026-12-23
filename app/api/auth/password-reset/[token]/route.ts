import { NextRequest, NextResponse } from "next/server";
import { completePasswordReset } from "@/lib/password-reset";

const INVALID_PASSWORD_RESPONSE = { error: "密碼至少需要 8 個字元" };

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const body: unknown = await req.json().catch(() => null);
  const password =
    typeof body === "object" && body !== null && "password" in body
      ? (body as { password?: unknown }).password
      : undefined;

  if (typeof password !== "string") {
    return NextResponse.json(INVALID_PASSWORD_RESPONSE, { status: 400 });
  }

  const { token } = await params;
  const result = await completePasswordReset(token, password);

  switch (result.status) {
    case "invalid":
      return NextResponse.json(
        { error: "重設連結無效，請重新提出申請" },
        { status: 400 }
      );
    case "used":
      return NextResponse.json(
        { error: "重設連結已使用，請重新提出申請" },
        { status: 400 }
      );
    case "expired":
      return NextResponse.json(
        { error: "重設連結已過期，請重新提出申請" },
        { status: 400 }
      );
    case "invalid_password":
      return NextResponse.json(INVALID_PASSWORD_RESPONSE, { status: 400 });
    case "success":
      return NextResponse.json({ message: "密碼重設成功" });
  }
}
