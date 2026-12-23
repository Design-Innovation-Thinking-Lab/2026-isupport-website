import Link from "next/link";
import AuthCard from "@/components/auth/AuthCard";
import { peekPasswordResetToken } from "@/lib/password-reset";
import ResetPasswordForm from "./reset-password-form";

type UnavailableStatus = "invalid" | "used" | "expired";

const STATUS_CONTENT: Record<UnavailableStatus, { title: string; body: string }> = {
  invalid: { title: "連結無效", body: "找不到對應的密碼重設連結，請重新提出申請。" },
  used: { title: "連結已使用過", body: "此密碼重設連結已經使用過，請重新提出申請。" },
  expired: { title: "連結已過期", body: "此密碼重設連結已超過效期，請重新提出申請。" },
};

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await peekPasswordResetToken(token);
  const content = result.status === "valid" ? null : STATUS_CONTENT[result.status];

  if (content) {
    return (
      <AuthCard title={content.title} center>
        <p className="tw-alead">{content.body}</p>
        <p className="tw-afoot">
          <Link href="/login">返回登入頁</Link>
        </p>
      </AuthCard>
    );
  }
  return <ResetPasswordForm token={token} />;
}
