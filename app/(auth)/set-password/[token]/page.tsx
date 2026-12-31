import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@/components/auth/AuthCard";
import HideTokenInUrl from "@/components/auth/HideTokenInUrl";
import SetPasswordForm from "@/components/auth/SetPasswordForm";
import { auth } from "@/lib/auth";
import { checkSetPasswordLink } from "@/lib/set-password";

// The address carries the token, so it is kept out of Referer headers.
export const metadata: Metadata = { title: "設定密碼", referrer: "no-referrer" };

const UNAVAILABLE = {
  signed_out: {
    title: "請先登入",
    body: "請先用原本的方式登入（例如 LINE），再打開信裡的連結一次。",
    link: { href: "/login", label: "前往登入" },
  },
  invalid: {
    title: "連結無效",
    body: "請從信裡重新打開連結，或重新寄送驗證信。",
    link: { href: "/set-password", label: "重新寄送驗證信" },
  },
  expired: {
    title: "連結已過期",
    body: "連結超過一小時就會失效，請重新寄送驗證信。",
    link: { href: "/set-password", label: "重新寄送驗證信" },
  },
  wrong_account: {
    title: "這個連結屬於另一個帳號",
    body: "請登出後，用當初要求設定密碼的帳號登入，再打開連結一次。",
    link: { href: "/member", label: "返回會員專區" },
  },
  has_password: {
    title: "密碼已經設定好了",
    body: "這個帳號可以用電子信箱和密碼登入。",
    link: { href: "/member", label: "返回會員專區" },
  },
} as const;

export default async function SetPasswordTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await auth();
  const result = session?.user?.id
    ? await checkSetPasswordLink(token, parseInt(session.user.id))
    : { status: "signed_out" as const };

  if (result.status === "valid") {
    return (
      <>
        <HideTokenInUrl path="/set-password/link" />
        <SetPasswordForm token={token} email={result.email} />
      </>
    );
  }

  const content = UNAVAILABLE[result.status];
  return (
    <AuthCard title={content.title} center>
      <HideTokenInUrl path="/set-password/link" />
      <p className="tw-alead">{content.body}</p>
      <p className="tw-afoot">
        <Link href={content.link.href}>{content.link.label}</Link>
      </p>
    </AuthCard>
  );
}
