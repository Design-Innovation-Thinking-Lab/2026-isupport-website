import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { completeSetPassword } from "@/lib/set-password";

const ERRORS = {
  invalid: { error: "連結無效，請重新寄送驗證信", status: 400 },
  expired: { error: "連結已過期，請重新寄送驗證信", status: 400 },
  wrong_account: { error: "這個連結屬於另一個帳號，請用原本的帳號登入", status: 403 },
  has_password: { error: "這個帳號已經有密碼了", status: 409 },
  email_taken: { error: "這個電子信箱已經被其他帳號使用", status: 409 },
  invalid_password: { error: "密碼至少需要 8 個字元", status: 400 },
} as const;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "請先登入" }, { status: 401 });

  const body: unknown = await req.json().catch(() => null);
  const password =
    typeof body === "object" && body !== null && "password" in body ? body.password : undefined;
  if (typeof password !== "string") {
    const { error, status } = ERRORS.invalid_password;
    return NextResponse.json({ error }, { status });
  }

  const { token } = await params;
  const result = await completeSetPassword(token, parseInt(session.user.id), password);
  if (result.status === "success") return NextResponse.json({ ok: true });

  const { error, status } = ERRORS[result.status];
  return NextResponse.json({ error }, { status });
}
