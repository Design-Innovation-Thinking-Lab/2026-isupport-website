"use client";

import { useState } from "react";

const UNAVAILABLE_MESSAGE = "目前無法送出，請稍後再試";

/** 還沒有密碼的帳號：輸入信箱、寄驗證信。已有信箱的帳號只能用原本的信箱。 */
export default function RequestSetPasswordForm({ currentEmail }: { currentEmail: string | null }) {
  const [email, setEmail] = useState(currentEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/set-password/request", {
        method: "POST",
        body: JSON.stringify({ email }),
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        setSentTo(email.trim());
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? UNAVAILABLE_MESSAGE);
    } catch {
      setError(UNAVAILABLE_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <p className="tw-alead" role="status">
        驗證信已寄到 {sentTo}。請用這個瀏覽器打開信裡的連結，再設定密碼。連結一小時內有效。
      </p>
    );
  }

  return (
    <>
      <p className="tw-alead">設定後，除了原本的登入方式，也可以用電子信箱和密碼登入。我們會先寄一封驗證信給您。</p>
      {error && (
        <div className="tw-fbox" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="tw-form">
        <div className="tw-fld">
          <label htmlFor="email">電子信箱</label>
          <input
            id="email"
            type="email"
            className="tw-inp"
            required
            readOnly={currentEmail !== null}
            autoComplete="email"
            placeholder="請輸入電子信箱"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <button type="submit" className="tw-fbtn" disabled={loading}>
          {loading ? "寄送中…" : "寄送驗證信"}
        </button>
      </form>
    </>
  );
}
