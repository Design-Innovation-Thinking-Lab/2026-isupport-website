"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthCard from "@/components/auth/AuthCard";

type UnavailableStatus = "invalid" | "used" | "expired";

const STATUS_CONTENT: Record<UnavailableStatus, { title: string; body: string }> = {
  invalid: { title: "連結無效", body: "找不到對應的密碼重設連結，請重新提出申請。" },
  used: { title: "連結已使用過", body: "此密碼重設連結已經使用過，請重新提出申請。" },
  expired: { title: "連結已過期", body: "此密碼重設連結已超過效期，請重新提出申請。" },
};

const ERROR_TO_STATUS: Record<string, UnavailableStatus> = {
  "重設連結無效，請重新提出申請": "invalid",
  "重設連結已使用，請重新提出申請": "used",
  "重設連結已過期，請重新提出申請": "expired",
};

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<UnavailableStatus | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/auth/password-reset/${encodeURIComponent(token)}`, {
        method: "POST",
        body: JSON.stringify({ password }),
        headers: { "Content-Type": "application/json" },
      });
      const data: unknown = await response.json().catch(() => null);
      const responseError =
        typeof data === "object" && data !== null && "error" in data &&
        typeof (data as { error?: unknown }).error === "string"
          ? (data as { error: string }).error
          : null;

      if (response.ok) {
        router.push("/login");
        return;
      }

      const unavailableStatus = responseError ? ERROR_TO_STATUS[responseError] : undefined;
      if (unavailableStatus) {
        setStatus(unavailableStatus);
        return;
      }

      setError(responseError ?? "密碼重設失敗，請稍後再試。");
    } catch {
      setError("密碼重設失敗，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }

  if (status) {
    const content = STATUS_CONTENT[status];
    return (
      <AuthCard title={content.title} center>
        <p className="tw-alead">{content.body}</p>
        <p className="tw-afoot">
          <Link href="/login">返回登入頁</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="設定新密碼" lead="請輸入至少 8 個字元的新密碼。">
      {error && (
        <div className="tw-fbox" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="tw-form">
        <div className="tw-fld">
          <label htmlFor="password">新密碼</label>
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
          {loading ? "設定中…" : "設定新密碼"}
        </button>
      </form>
    </AuthCard>
  );
}
