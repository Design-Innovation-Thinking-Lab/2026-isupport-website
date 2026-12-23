"use client";

import { signIn } from "next-auth/react";
import AuthCard from "@/components/auth/AuthCard";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import LineLoginForm from "@/components/auth/LineLoginForm";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  // Read from the URL on every render: the LINE action redirects back to this
  // page without remounting it, so state initialised from the URL would miss it.
  const lineNotice =
    urlError === "line_not_configured" ? "LINE 登入尚未設定，請改用電子信箱登入。" : null;

  const [showEmail, setShowEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError && urlError !== "line_not_configured" ? "登入失敗，請重試。" : null
  );
  const shownError = error ?? lineNotice;
  // The address the user entered when the password matched an unverified account.
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  async function handleEmailLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setUnverifiedEmail(null);
    const data = new FormData(e.currentTarget);
    const email = data.get("email") as string;
    const result = await signIn("credentials", {
      email,
      password: data.get("password"),
      redirect: false,
    });
    if (result?.code === "email_not_verified") {
      setError("這個信箱還沒有完成驗證。請到信箱點驗證連結；找不到信的話，可以重寄一封。");
      setUnverifiedEmail(email);
      setLoading(false);
    } else if (result?.error) {
      setError("Email 或密碼錯誤。");
      setLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <AuthCard
      title="會員登入"
      back={
        <button type="button" className="tw-tbtn tw-backbtn" onClick={handleBack}>
          ← 返回上一頁
        </button>
      }
    >
      {shownError && (
        <div className="tw-fbox" role="alert">
          {shownError}
        </div>
      )}

      {unverifiedEmail !== null && (
        <div className="tw-resend-box">
          <ResendVerificationForm initialEmail={unverifiedEmail} />
        </div>
      )}

      {/* LINE 主要登入按鈕 */}
      <div className="tw-main-login">
        <p className="tw-alead">使用 LINE 帳號快速登入，無需設定密碼</p>
        <LineLoginForm
          target="login"
          label="使用 LINE 登入"
          className="tw-fbtn tw-lineapp"
          // Clears an earlier email-login message before leaving for LINE.
          onClick={() => { setError(null); setUnverifiedEmail(null); }}
        />
      </div>

      {/* 信箱登入（次要，可展開） */}
      <div className="tw-toggle-row">
        <button
          type="button"
          className="tw-tbtn"
          aria-expanded={showEmail}
          onClick={() => { setShowEmail(!showEmail); setError(null); setUnverifiedEmail(null); }}
        >
          {showEmail ? "收起信箱登入" : "用信箱登入"}
        </button>
      </div>

      {showEmail && (
        <form onSubmit={handleEmailLogin} className="tw-form">
          <div className="tw-fld">
            <label htmlFor="email">電子信箱</label>
            <input
              id="email"
              name="email"
              type="email"
              className="tw-inp"
              required
              autoFocus
              autoComplete="username"
              placeholder="請輸入電子信箱"
            />
          </div>
          <div className="tw-fld">
            <label htmlFor="password">密碼</label>
            <input
              id="password"
              name="password"
              type="password"
              className="tw-inp"
              required
              autoComplete="current-password"
              placeholder="請輸入密碼"
            />
            <p className="tw-forgot">
              <Link href="/forgot-password">忘記密碼？</Link>
            </p>
          </div>
          <button type="submit" className="tw-fbtn" disabled={loading}>
            {loading ? "登入中…" : "登入"}
          </button>
        </form>
      )}

      <p className="tw-afoot">
        還沒有帳號嗎？ <Link href="/register">免費註冊</Link>
      </p>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
