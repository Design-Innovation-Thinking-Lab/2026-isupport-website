"use client";

import { useState } from "react";

// 淡藍色的提示橫幅（2026-11-18 研究者定案：改淡藍，不用警告黃）；樣式在 globals.css 的 .tw-banner
export default function EmailVerificationBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (dismissed) return null;

  async function handleResend() {
    setStatus("sending");
    const res = await fetch("/api/auth/verify-email/send", { method: "POST" });
    setStatus(res.ok ? "sent" : "error");
  }

  return (
    <div className="tw-banner">
      <svg className="tw-bi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 7.6v.2" />
      </svg>
      <span className="tw-bmsg">您的電子信箱尚未驗證，部分功能（如重設密碼）將無法使用。</span>
      {status === "sent" ? (
        <span className="tw-bsent" role="status">驗證信已寄出，請至信箱查收</span>
      ) : (
        <button type="button" className="tw-bbtn" onClick={handleResend} disabled={status === "sending"}>
          {status === "sending" ? "寄送中…" : status === "error" ? "寄送失敗，再試一次" : "重寄驗證信"}
        </button>
      )}
      <button type="button" className="tw-bx" onClick={() => setDismissed(true)} aria-label="關閉">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
