import Link from "next/link";
import { Suspense } from "react";
import AuthCard from "@/components/auth/AuthCard";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";

// `next` is the follow-up for each status: a verified user goes to sign in,
// everyone else can request a new link without signing in.
const STATUS_CONTENT: Record<
  string,
  { title: string; body: string; next: "login" | "resend" }
> = {
  verified: { title: "驗證成功", body: "您的電子信箱已完成驗證，現在可以登入了。", next: "login" },
  used: { title: "連結已使用過", body: "此驗證連結先前已經被使用，若您的帳號尚未顯示為已驗證，請重新寄送驗證信。", next: "resend" },
  expired: { title: "連結已過期", body: "此驗證連結已超過 24 小時效期，請在下面輸入信箱重寄一封。", next: "resend" },
  invalid: { title: "連結無效", body: "找不到對應的驗證連結，請確認您點擊的是最新收到的信件。", next: "resend" },
};

async function VerifyEmailStatus({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const content = STATUS_CONTENT[status ?? ""] ?? STATUS_CONTENT.invalid;

  return (
    <AuthCard title={content.title} center>
      <p className="tw-alead">{content.body}</p>
      {content.next === "login" ? (
        <p className="tw-aact">
          <Link href="/login" className="tw-fbtn tw-fbtn-link">前往登入</Link>
        </p>
      ) : (
        <div className="tw-resend-box">
          <ResendVerificationForm />
        </div>
      )}
      <p className="tw-afoot">
        <Link href="/">返回首頁</Link>
      </p>
    </AuthCard>
  );
}

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <VerifyEmailStatus searchParams={searchParams} />
    </Suspense>
  );
}
