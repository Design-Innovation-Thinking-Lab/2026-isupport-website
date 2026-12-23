"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics/events";
import ResearchOnboarding from "@/components/demographics/ResearchOnboarding";

// 同意視窗在 /join 重新打開時，人口學欄位一律當作沒填（人口學問題目前關閉；開啟時由視窗自己續問）。
const NO_ANSWERS = { ageBracket: null, gender: null, educationLevel: null, city: null, occupation: null };

// 伺服器回 consent_required（沒同意或婉拒）時，不顯示在錯誤列，改顯示這句加「重新閱讀研究說明」按鈕。
const CONSENT_DECLINED_TEXT = "您先前選擇不參與研究。若想加入，請按下方按鈕重新閱讀研究說明。";

const MESSAGES: Record<string, string> = {
  invalid_input: "請填研究編號，電話請填最後 3 個數字。",
  mismatch: "研究編號或電話末 3 碼不正確，請再確認一次。",
  contact_team: "這個研究編號目前無法綁定，請聯絡研究團隊。",
  already_bound: "您的帳號已經綁定其他研究編號，如需更改請聯絡研究團隊。",
  unauthorized: "登入已過期，請重新整理頁面再登入一次。",
};

/** 要等多久：一小時以內寫「N 分鐘」，更久寫「N 小時」（研究編號被鎖住時最多一天）。 */
function waitText(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes <= 60 ? `${minutes} 分鐘` : `${Math.ceil(minutes / 60)} 小時`;
}

/** /join 的綁定表單：研究編號＋電話末 3 碼，成功後到會員頁。 */
export default function JoinForm({ consentDeclined = false }: { consentDeclined?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 婉拒者進頁就要看到重新同意的入口；送出時伺服器回 consent_required 也會打開同一個入口。
  const [needsConsent, setNeedsConsent] = useState(consentDeclined);
  const [consentOpen, setConsentOpen] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studyId: String(form.get("studyId") ?? ""),
          phoneLast3: String(form.get("phoneLast3") ?? ""),
        }),
      });
      if (res.ok) {
        trackEvent("join_complete");
        router.push("/member");
        router.refresh();
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string; retryAfterSeconds?: number } | null;
      if (body?.error === "consent_required") {
        setNeedsConsent(true);
      } else if (body?.error === "rate_limited") {
        setError(`嘗試次數太多，請 ${waitText(body.retryAfterSeconds ?? 900)}後再試，或聯絡研究團隊。`);
      } else {
        setError(MESSAGES[body?.error ?? ""] ?? "綁定失敗，請稍後再試。");
      }
    } catch {
      setError("網路連線有問題，請稍後再試。");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
    {needsConsent && (
      <div role="alert">
        <p>{CONSENT_DECLINED_TEXT}</p>
        <button type="button" className="tw-fbtn" onClick={() => setConsentOpen(true)}>
          重新閱讀研究說明
        </button>
      </div>
    )}
    {consentOpen && (
      <ResearchOnboarding
        consentGranted={null}
        initial={NO_ANSWERS}
        onConsentSaved={(granted) => setNeedsConsent(!granted)}
        onClose={() => {
          setConsentOpen(false);
          // 讓版面上的 ResearchGate 依新的同意狀態重算。
          router.refresh();
        }}
      />
    )}
    <form onSubmit={handleSubmit} className="tw-form" noValidate>
      <div className="tw-fld">
        <label htmlFor="studyId">研究編號</label>
        <input
          id="studyId"
          name="studyId"
          className="tw-inp"
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="例如 F01"
        />
      </div>
      <div className="tw-fld">
        <label htmlFor="phoneLast3">聯絡電話最後 3 碼</label>
        <input
          id="phoneLast3"
          name="phoneLast3"
          className="tw-inp"
          required
          inputMode="numeric"
          pattern="[0-9]{3}"
          maxLength={3}
          autoComplete="off"
          placeholder="例如 678"
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="tw-fbtn" disabled={pending}>
        {pending ? "確認中…" : "確認加入"}
      </button>
    </form>
    </>
  );
}
