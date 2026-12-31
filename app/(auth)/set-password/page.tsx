import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import RequestSetPasswordForm from "@/components/auth/RequestSetPasswordForm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "設定信箱和密碼" };

export default async function SetPasswordPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { emailAddress: true, passwordDigest: true },
  });
  if (!user) redirect("/login");

  return (
    <AuthCard title="設定信箱和密碼">
      {user.passwordDigest ? (
        <p className="tw-alead">這個帳號已經有密碼，可以用電子信箱和密碼登入。</p>
      ) : (
        <RequestSetPasswordForm currentEmail={user.emailAddress} />
      )}
      <p className="tw-afoot">
        <Link href="/member">返回會員專區</Link>
      </p>
    </AuthCard>
  );
}
