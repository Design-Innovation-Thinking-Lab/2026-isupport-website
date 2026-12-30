"use client";

import Link from "next/link";
import { useState } from "react";
import AuthCard from "@/components/auth/AuthCard";

const FAILED_MESSAGE = "密碼沒有設定成功，請稍後再試";

export default function SetPasswordForm({ token, email }: { token: string; email: string }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/set-password/${encodeURIComponent(token)}`, {
        method: "POST",
        body: JSON.stringify({ password }),
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        setDone(true);
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? FAILED_MESSAGE);
    } catch {
      setError(FAILED_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthCard title="設定完成" center>
        <p className="tw-alead" role="status">
          之後可以用 {email} 和密碼登入。
        </p>
        <p className="tw-afoot">
          <Link href="/member">返回會員專區</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="設定密碼" lead={`登入信箱：${email}`}>
      {error && (
        <div className="tw-fbox" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="tw-form">
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <div className="tw-fld">
          <label htmlFor="password">密碼</label>
          <input
            id="password"
            type="password"
            className="tw-inp"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="至少 8 個字元"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <button type="submit" className="tw-fbtn" disabled={loading}>
          {loading ? "設定中…" : "設定密碼"}
        </button>
      </form>
    </AuthCard>
  );
}
