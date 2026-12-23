"use client";

import { useId, useState } from "react";

interface ResendVerificationFormProps {
  initialEmail?: string;
}

type Feedback = { kind: "success" | "error"; text: string } | null;

const RATE_LIMITED_MESSAGE = "剛剛已經寄過，請過幾分鐘再試。";
const FAILED_MESSAGE = "重寄沒有成功，請稍後再試。";

// Resends the verification email without a session, so it works from the
// registration completion screen, the login page, and the expired-link page.
export default function ResendVerificationForm({ initialEmail = "" }: ResendVerificationFormProps) {
  const inputId = useId();
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (response.ok) {
        const data: unknown = await response.json().catch(() => null);
        const message =
          typeof data === "object" && data !== null && "message" in data
            ? (data as { message?: unknown }).message
            : undefined;
        setFeedback({ kind: "success", text: typeof message === "string" ? message : "已重寄驗證信。" });
      } else if (response.status === 429) {
        setFeedback({ kind: "error", text: RATE_LIMITED_MESSAGE });
      } else {
        setFeedback({ kind: "error", text: FAILED_MESSAGE });
      }
    } catch {
      setFeedback({ kind: "error", text: FAILED_MESSAGE });
    }
    setSending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="tw-form tw-resend">
      <div className="tw-fld">
        <label htmlFor={inputId}>電子信箱</label>
        <input
          id={inputId}
          className="tw-inp"
          type="email"
          required
          autoComplete="username"
          placeholder="請輸入電子信箱"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <button type="submit" className="tw-fbtn" disabled={sending}>
        {sending ? "寄送中…" : "重寄驗證信"}
      </button>
      {feedback && (
        <p role={feedback.kind === "error" ? "alert" : "status"} className={feedback.kind === "error" ? "tw-ferr" : "tw-fok"}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}
