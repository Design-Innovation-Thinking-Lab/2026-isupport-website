"use client";

import Link from "next/link";
import { useState } from "react";
import AuthCard from "@/components/auth/AuthCard";

const CONFIRMATION_MESSAGE = "若該信箱已註冊，將收到重設信";
const RATE_LIMITED_MESSAGE = "嘗試次數過多，請稍後再試";
const UNAVAILABLE_MESSAGE = "目前無法送出，請稍後再試";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email }),
        headers: { "Content-Type": "application/json" },
      });

      // Only the rate-limit answer is surfaced separately: it is the same for
      // every address, so it reveals nothing about whether one is registered,
      // and hiding it would leave the user waiting for mail that never comes.
      if (res.status === 429) {
        setResult(RATE_LIMITED_MESSAGE);
      } else if (res.ok) {
        setResult(CONFIRMATION_MESSAGE);
      } else {
        setResult(UNAVAILABLE_MESSAGE);
      }
    } catch {
      setResult(UNAVAILABLE_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="忘記密碼">
      {result ? (
        <p className="tw-alead" role="status">
          {result}
        </p>
      ) : (
        <>
          <p className="tw-alead">輸入電子信箱，我們會寄送密碼重設連結。</p>
          <form onSubmit={handleSubmit} className="tw-form">
            <div className="tw-fld">
              <label htmlFor="email">電子信箱</label>
              <input
                id="email"
                type="email"
                className="tw-inp"
                required
                autoComplete="email"
                placeholder="請輸入電子信箱"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <button type="submit" className="tw-fbtn" disabled={loading}>
              {loading ? "送出中…" : "寄送重設連結"}
            </button>
          </form>
        </>
      )}
      <p className="tw-afoot">
        <Link href="/login">返回登入頁</Link>
      </p>
    </AuthCard>
  );
}
