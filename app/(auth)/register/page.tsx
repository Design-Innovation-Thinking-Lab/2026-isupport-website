"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import LineLoginForm from "@/components/auth/LineLoginForm";

type UserType = "medical_staff" | "general_public" | null;
type CaregiverType = "family_caregiver" | "non_caregiver" | null;

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [userType, setUserType] = useState<UserType>(null);
  const [caregiverType, setCaregiverType] = useState<CaregiverType>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Read from the URL on every render: the LINE action redirects back to this
  // page without remounting it, so state initialised from the URL would miss it.
  const lineNotice =
    searchParams.get("error") === "line_not_configured"
      ? "LINE 登入尚未設定，請改用電子信箱登入。"
      : null;
  const [error, setError] = useState<string | null>(null);
  const shownError = error ?? lineNotice;
  const [showLoginLink, setShowLoginLink] = useState(false);
  // Set once the account exists; replaces the form with the completion screen.
  const [completed, setCompleted] = useState<{ email: string; emailSent: boolean } | null>(null);

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  const identityComplete =
    userType === "medical_staff" ||
    (userType === "general_public" && caregiverType !== null);

  function handleLineRegister(e: React.MouseEvent<HTMLButtonElement>) {
    if (!identityComplete) {
      e.preventDefault();
      setError("請先選擇您的身份");
      return;
    }
    // An earlier message would otherwise hide the LINE notice this action may
    // redirect back with.
    setError(null);
    setShowLoginLink(false);
  }

  async function handleEmailRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!identityComplete) { setError("請先選擇您的身份"); return; }
    setLoading(true);
    setError(null);

    const res = await fetch("/api/register", {
      method: "POST",
      body: JSON.stringify({ email, password, userType, caregiverType }),
      headers: { "Content-Type": "application/json" },
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "註冊失敗");
      setLoading(false);
      return;
    }

    // No auto sign-in: the account can only sign in after the email is verified.
    setCompleted({ email: email.trim(), emailSent: data.emailSent === true });
    setLoading(false);
  }

  if (completed) {
    return (
      <AuthCard title="帳號已建立" wide>
        <p className="tw-alead">
          {completed.emailSent
            ? `驗證信已寄到 ${completed.email}。請到信箱點驗證連結，完成後就能登入。沒收到的話，可以按下面的按鈕重寄。`
            : "帳號已經建立，但驗證信沒有寄出去。請按下面的按鈕重寄一次。"}
        </p>
        <ResendVerificationForm initialEmail={completed.email} />
        <p className="tw-afoot">
          <Link href="/login">前往登入</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="建立帳號"
      lead="加入 TW iSupport"
      wide
      back={
        <button type="button" className="tw-tbtn tw-backbtn" onClick={handleBack}>
          ← 返回上一頁
        </button>
      }
    >
      {shownError && (
        <div className="tw-fbox" role="alert">
          {shownError}
          {showLoginLink && (
            <> <Link href="/login">前往登入</Link></>
          )}
        </div>
      )}

      {/* Step 1: Identity */}
      <fieldset className="tw-fld tw-fset">
        <legend>您的身份</legend>
        <div className="tw-chs tw-two">
          <label className="tw-ch">
            <input type="radio" name="userType" checked={userType === "medical_staff"}
              onChange={() => { setUserType("medical_staff"); setCaregiverType(null); setError(null); }} />
            <span className="tw-mk" aria-hidden="true" />
            <span className="tw-tx">
              <b>醫護人員</b>
              <small>醫師、護理師、社工等</small>
            </span>
          </label>
          <label className="tw-ch">
            <input type="radio" name="userType" checked={userType === "general_public"}
              onChange={() => { setUserType("general_public"); setError(null); }} />
            <span className="tw-mk" aria-hidden="true" />
            <span className="tw-tx">
              <b>一般民眾</b>
              <small>家屬或有興趣者</small>
            </span>
          </label>
        </div>
      </fieldset>

      {userType === "general_public" && (
        <fieldset className="tw-fld tw-fset">
          <legend>學習原因</legend>
          <div className="tw-chs tw-two">
            <label className="tw-ch">
              <input type="radio" name="caregiverType" checked={caregiverType === "family_caregiver"}
                onChange={() => { setCaregiverType("family_caregiver"); setError(null); }} />
              <span className="tw-mk" aria-hidden="true" />
              <span className="tw-tx">
                <b>家庭照顧者</b>
                <small>正在照顧失智症家人</small>
              </span>
            </label>
            <label className="tw-ch">
              <input type="radio" name="caregiverType" checked={caregiverType === "non_caregiver"}
                onChange={() => { setCaregiverType("non_caregiver"); setError(null); }} />
              <span className="tw-mk" aria-hidden="true" />
              <span className="tw-tx">
                <b>無照顧對象</b>
                <small>預防保健或興趣學習</small>
              </span>
            </label>
          </div>
        </fieldset>
      )}

      {/* LINE 主要註冊按鈕 */}
      <div className="tw-main-login tw-divided">
        <p className="tw-alead">使用 LINE 帳號快速註冊，無需設定密碼</p>
        <LineLoginForm
          target="register"
          label="使用 LINE 註冊"
          className={`tw-fbtn tw-lineapp${identityComplete ? "" : " is-off"}`}
          onClick={handleLineRegister}
        >
          <input type="hidden" name="userType" value={userType ?? ""} />
          <input type="hidden" name="caregiverType" value={caregiverType ?? ""} />
        </LineLoginForm>
        {!identityComplete && (
          <p className="tw-anote">請先在上方選擇身份</p>
        )}
      </div>

      {/* 信箱註冊（次要，可展開） */}
      <div className="tw-toggle-row">
        <button
          type="button"
          className="tw-tbtn"
          aria-expanded={showEmail}
          onClick={() => { setShowEmail(!showEmail); setError(null); setShowLoginLink(false); }}
        >
          {showEmail ? "收起信箱註冊" : "用信箱註冊"}
        </button>
      </div>

      {showEmail && (
        <form onSubmit={handleEmailRegister} className="tw-form">
          <div className="tw-fld">
            <label htmlFor="email">電子信箱</label>
            <input
              id="email" type="email" className="tw-inp" required autoComplete="username"
              placeholder="請輸入電子信箱"
              value={email} onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="tw-fld">
            <label htmlFor="password">密碼</label>
            <input
              id="password" type="password" className="tw-inp" required autoComplete="new-password"
              placeholder="至少 8 個字元"
              minLength={8}
              value={password} onChange={(e) => setPassword(e.target.value)}
            />
            <p className="tw-fhint">密碼至少需要 8 個字元</p>
          </div>
          <button type="submit" className="tw-fbtn" disabled={loading}>
            {loading ? "處理中…" : "建立帳號"}
          </button>
        </form>
      )}

      <p className="tw-afoot">
        已經有帳號了？ <Link href="/login">登入</Link>
      </p>
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
