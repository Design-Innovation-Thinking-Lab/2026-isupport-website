"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AGE_BRACKETS,
  GENDERS,
  EDUCATION_LEVELS,
  CITIES,
  OCCUPATIONS,
  RESEARCH_CONSENT_DOC_URL,
  DEMOGRAPHICS_PROMPT_ENABLED,
  type DemographicOption,
} from "@/lib/research";

interface Answers {
  ageBracket: string | null;
  gender: string | null;
  educationLevel: string | null;
  city: string | null;
  occupation: string | null;
}

interface Props {
  // null = 尚未回應同意；true = 已同意；false 不會傳進來（婉拒者不渲染）
  consentGranted: boolean | null;
  initial: Answers;
  // 只有 /join 的「重新閱讀研究說明」會傳：同意或婉拒寫入後通知呼叫端，視窗關閉時再通知一次。
  // 一般頁面的 ResearchGate 不傳，行為不變。
  onConsentSaved?: (granted: boolean) => void;
  onClose?: () => void;
}

// 同一 session 關閉人口學後不再彈；跨 session 才續問。
const SESSION_KEY = "iSupport_demographic_dismissed";

type Field = keyof Answers;

const CITY_OPTIONS: readonly DemographicOption[] = CITIES.map((c) => ({ value: c, label: c }));

const QUESTIONS: {
  field: Field;
  title: string;
  hint: string;
  type: "chips" | "select";
  options: readonly DemographicOption[];
}[] = [
  { field: "ageBracket", title: "您的年齡", hint: "協助我們了解學習者的年齡分佈", type: "chips", options: AGE_BRACKETS },
  { field: "gender", title: "您的性別", hint: "僅用於研究統計", type: "chips", options: GENDERS },
  { field: "educationLevel", title: "您的教育程度", hint: "僅用於研究統計", type: "chips", options: EDUCATION_LEVELS },
  { field: "city", title: "您的居住縣市", hint: "協助我們了解使用者的地理分佈", type: "select", options: CITY_OPTIONS },
  { field: "occupation", title: "您的職業類別", hint: "僅用於研究統計", type: "chips", options: OCCUPATIONS },
];

const TOTAL = QUESTIONS.length;

function firstUnanswered(a: Answers): number {
  const i = QUESTIONS.findIndex((q) => !a[q.field]);
  return i < 0 ? 0 : i;
}

// 通知既有導覽 tour：研究流程已結束，可以接手顯示。
function signalDone() {
  if (typeof window === "undefined") return;
  (window as unknown as { __researchDone?: boolean }).__researchDone = true;
  window.dispatchEvent(new Event("research:done"));
}

const backdrop: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
  display: "flex", alignItems: "center", justifyContent: "center",
  padding: "1rem", zIndex: 1000,
};
const card: React.CSSProperties = {
  background: "var(--color-surface)", borderRadius: "16px", padding: "1.75rem",
  maxWidth: "440px", width: "100%", boxShadow: "var(--shadow-md, 0 10px 40px rgba(0,0,0,0.2))",
};

export default function ResearchOnboarding({ consentGranted, initial, onConsentSaved, onClose }: Props) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(true);
  const [phase, setPhase] = useState<"consent" | "demographics" | "thanks">(
    consentGranted == null ? "consent" : "demographics",
  );
  const [answers, setAnswers] = useState<Answers>(initial);
  const [step, setStep] = useState<number>(() => firstUnanswered(initial));
  const [selected, setSelected] = useState<string | null>(() => initial[QUESTIONS[firstUnanswered(initial)].field]);
  const [loading, setLoading] = useState<"grant" | "decline" | "next" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmSkip, setConfirmSkip] = useState(false);

  useEffect(() => {
    // Mounted is deliberately set after hydration before browser-only state is read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    if (consentGranted != null && sessionStorage.getItem(SESSION_KEY) === "1") {
      setVisible(false);
      signalDone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finish() {
    setVisible(false);
    signalDone();
    onClose?.();
  }

  async function respondConsent(granted: boolean) {
    setLoading(granted ? "grant" : "decline");
    setError(null);
    const res = await fetch("/api/profile/consent", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ granted }),
    }).catch(() => null);
    if (!res || !res.ok) { setError("儲存失敗，請再試一次。"); setLoading(null); return; }
    setLoading(null);
    onConsentSaved?.(granted);
    // 人口學問題關閉時，同意後也直接結束。
    if (granted && DEMOGRAPHICS_PROMPT_ENABLED) setPhase("demographics");
    else finish();
  }

  // 防呆：選項僅設定本地高亮，不儲存、不前進。
  function pick(value: string) {
    if (loading) return;
    setSelected(value);
  }

  // 按「下一頁／完成」才儲存並前進。
  async function goNext() {
    if (!selected) return;
    const q = QUESTIONS[step];
    setLoading("next");
    setError(null);
    const res = await fetch("/api/profile", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [q.field]: selected }),
    }).catch(() => null);
    if (!res || !res.ok) { setError("儲存失敗，請再試一次。"); setLoading(null); return; }
    setLoading(null);
    const nextAnswers = { ...answers, [q.field]: selected };
    setAnswers(nextAnswers);
    if (step >= TOTAL - 1) {
      setPhase("thanks");
    } else {
      const ns = step + 1;
      setStep(ns);
      setSelected(nextAnswers[QUESTIONS[ns].field] ?? null);
    }
  }

  function goPrev() {
    if (step === 0 || loading) return;
    const ps = step - 1;
    setStep(ps);
    setSelected(answers[QUESTIONS[ps].field] ?? null);
  }

  function dismissDemographics() {
    sessionStorage.setItem(SESSION_KEY, "1");
    finish();
  }

  if (!mounted || !visible) return null;
  // The consent document is what this modal links to — never cover it.
  if (pathname === RESEARCH_CONSENT_DOC_URL) return null;

  // ── 同意階段 ──
  if (phase === "consent") {
    return (
      <div style={backdrop} role="dialog" aria-modal="true" aria-labelledby="research-title">
        <div style={card}>
          <h2 id="research-title" style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>邀請您參與研究</h2>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.95rem", lineHeight: 1.7, marginBottom: "0.75rem" }}>
            本平台為學術研究計畫的一部分。若您同意，我們會把您註冊時選的身分類型，以及您在網站上的使用紀錄（例如照顧指南的閱讀進度、瀏覽與登入紀錄）納入研究分析，資料將以匿名方式處理。
            您可以隨時婉拒——無論是否參與，都能完整使用平台的所有功能。
          </p>
          <p style={{ fontSize: "0.9rem", marginBottom: "1.25rem" }}>
            <a href={RESEARCH_CONSENT_DOC_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-primary)" }}>閱讀完整知情同意書 →</a>
          </p>
          {error && <div style={{ color: "var(--color-error)", background: "#fee2e2", padding: "0.6rem 0.85rem", borderRadius: "8px", fontSize: "0.88rem", marginBottom: "1rem" }}>{error}</div>}
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button type="button" onClick={() => respondConsent(false)} disabled={loading !== null}
              style={{ flex: 1, padding: "0.7rem", borderRadius: "999px", border: "1px solid var(--color-border)", background: "white", cursor: loading ? "not-allowed" : "pointer", fontWeight: 500, color: "var(--color-text-muted)" }}>
              {loading === "decline" ? "處理中…" : "暫不參與"}
            </button>
            <button type="button" onClick={() => respondConsent(true)} disabled={loading !== null}
              style={{ flex: 2, padding: "0.7rem", borderRadius: "999px", backgroundColor: "var(--color-primary)", color: "white", fontWeight: 600, border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
              {loading === "grant" ? "處理中…" : "我同意參與研究"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 感謝頁 ──
  if (phase === "thanks") {
    return (
      <div style={backdrop} role="dialog" aria-modal="true" aria-labelledby="thanks-title">
        <div style={card}>
          <div style={{ fontSize: "2.5rem", textAlign: "center", marginBottom: "0.75rem" }}>🙏</div>
          <h2 id="thanks-title" style={{ fontSize: "1.3rem", textAlign: "center", marginBottom: "0.5rem" }}>感謝您的填寫！</h2>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.95rem", lineHeight: 1.7, textAlign: "center", marginBottom: "1.5rem" }}>
            您的回答對失智照護研究非常寶貴，也將幫助我們為您提供更適合的學習內容。
          </p>
          <button type="button" onClick={finish}
            style={{ width: "100%", padding: "0.8rem", borderRadius: "999px", backgroundColor: "var(--color-primary)", color: "white", fontWeight: 600, border: "none", cursor: "pointer" }}>
            開始學習
          </button>
        </div>
      </div>
    );
  }

  // ── 軟性引導：跳過前的二次確認 ──
  if (confirmSkip) {
    const remaining = TOTAL - QUESTIONS.filter((q) => answers[q.field]).length;
    return (
      <div style={backdrop} role="dialog" aria-modal="true">
        <div style={card}>
          <div style={{ fontSize: "2rem", textAlign: "center", marginBottom: "0.75rem" }}>🙏</div>
          <h2 style={{ fontSize: "1.2rem", textAlign: "center", marginBottom: "0.5rem" }}>只差 {remaining} 題就完成了</h2>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.95rem", lineHeight: 1.7, textAlign: "center", marginBottom: "1.5rem" }}>
            您的回答對失智照護研究非常寶貴，大約再 {remaining * 8} 秒就能完成。確定要跳過嗎？
          </p>
          <button type="button" onClick={() => setConfirmSkip(false)}
            style={{ width: "100%", padding: "0.8rem", borderRadius: "999px", backgroundColor: "var(--color-primary)", color: "white", fontWeight: 600, border: "none", cursor: "pointer", marginBottom: "0.6rem" }}>
            繼續填寫
          </button>
          <button type="button" onClick={dismissDemographics}
            style={{ width: "100%", background: "none", border: "none", cursor: "pointer", color: "var(--color-text-muted)", fontSize: "0.8rem", textDecoration: "underline" }}>
            還是先跳過
          </button>
        </div>
      </div>
    );
  }

  // ── 人口學作答（選項→下一頁 防呆）──
  const q = QUESTIONS[step];
  const isLast = step === TOTAL - 1;

  return (
    <div style={backdrop} role="dialog" aria-modal="true" aria-labelledby="demo-title">
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
          <span style={{ fontSize: "0.85rem", color: "var(--color-text-main)", fontWeight: 500 }}>第 {step + 1} / {TOTAL} 題</span>
          <button type="button" onClick={() => setConfirmSkip(true)} aria-label="稍後再說"
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-muted)", fontSize: "0.72rem", opacity: 0.6 }}>
            稍後再說
          </button>
        </div>

        <h2 id="demo-title" style={{ fontSize: "1.25rem", marginBottom: "0.25rem" }}>{q.title}</h2>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>{q.hint}</p>

        {q.type === "select" ? (
          <select value={selected ?? ""} disabled={loading !== null}
            onChange={(e) => pick(e.target.value)}
            style={{ width: "100%", padding: "0.75rem 1rem", borderRadius: "12px", border: "2px solid var(--color-border)", background: "white", fontSize: "1rem", marginBottom: "1.25rem", cursor: loading ? "not-allowed" : "pointer" }}>
            <option value="">請選擇…</option>
            {q.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", marginBottom: "1.25rem" }}>
            {q.options.map((opt) => {
              const active = selected === opt.value;
              return (
                <button key={opt.value} type="button" onClick={() => pick(opt.value)} disabled={loading !== null}
                  aria-pressed={active}
                  style={{
                    display: "block", width: "100%", textAlign: "left", padding: "0.75rem 1rem", borderRadius: "12px",
                    border: `2px solid ${active ? "var(--color-primary)" : "var(--color-border)"}`,
                    background: active ? "var(--color-primary-soft, rgba(37,99,235,0.08))" : "white",
                    color: active ? "var(--color-primary)" : "inherit",
                    fontWeight: active ? 600 : 400,
                    cursor: loading ? "not-allowed" : "pointer", fontSize: "1rem",
                  }}>
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {error && <div style={{ color: "var(--color-error)", background: "#fee2e2", padding: "0.6rem 0.85rem", borderRadius: "8px", fontSize: "0.88rem", marginBottom: "1rem" }}>{error}</div>}

        <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
          {step > 0 && (
            <button type="button" onClick={goPrev} disabled={loading !== null}
              style={{ flex: 1, padding: "0.7rem", borderRadius: "999px", border: "1px solid var(--color-border)", background: "white", cursor: loading ? "not-allowed" : "pointer", fontWeight: 500, color: "var(--color-text-muted)" }}>
              上一頁
            </button>
          )}
          <button type="button" onClick={goNext} disabled={loading !== null || !selected}
            style={{ flex: 2, padding: "0.7rem", borderRadius: "999px", backgroundColor: "var(--color-primary)", color: "white", fontWeight: 600, border: "none", cursor: loading !== null || !selected ? "not-allowed" : "pointer", opacity: loading !== null || !selected ? 0.5 : 1 }}>
            {loading === "next" ? "儲存中…" : isLast ? "完成" : "下一頁"}
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.4rem", justifyContent: "center" }}>
          {QUESTIONS.map((_, i) => (
            <span key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", background: i <= step ? "var(--color-primary)" : "var(--color-border)" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
