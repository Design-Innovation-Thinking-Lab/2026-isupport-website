/**
 * 前測 Google Form 的題目標題 → 網站欄位。
 * 表單題目改名時只改這裡。每個欄位列一組候選標題，比對時忽略前後空白、結尾冒號與星號。
 * 其他題目不逐題對應，整筆答案原樣存進 Participant.formData。
 */
export const FORM_FIELD_TITLES = {
  studyId: ["研究編號", "受測者編號", "受試者編號", "編號"],
  fullName: ["姓名", "您的姓名", "照顧者姓名"],
  contactPhone: ["聯絡電話", "手機號碼", "手機", "電話", "您的聯絡電話"],
} as const;

export type FormValues = Record<string, string | string[]>;

function normalizeTitle(title: string): string {
  return title.trim().replace(/[\s:：*＊]+$/u, "").trim();
}

function answerText(value: string | string[] | undefined): string {
  if (value == null) return "";
  const parts = Array.isArray(value) ? value : [value];
  return parts.map((p) => String(p).trim()).filter(Boolean).join(", ");
}

/** 依候選標題找答案；找不到或答案空白回 null。 */
export function pickAnswer(values: FormValues, titles: readonly string[]): string | null {
  const wanted = new Set(titles.map(normalizeTitle));
  for (const [key, value] of Object.entries(values)) {
    if (!wanted.has(normalizeTitle(key))) continue;
    const text = answerText(value);
    if (text) return text;
  }
  return null;
}

/** 研究編號正規化：去掉所有空白、轉大寫（" f 01 " → "F01"）。 */
export function normalizeStudyId(raw: string): string {
  return raw.replace(/\s+/gu, "").toUpperCase();
}

/**
 * 研究編號的合理格式（正規化後）：英數與連字號、1～20 個字（A01、TEST-001 都符合）。
 * 表單匯入與 /api/join 共用：匯入端收得進來的編號，綁定端一定認得（Codex 2026-12-22 P2）。
 */
export function isValidStudyId(normalized: string): boolean {
  return /^[A-Z0-9-]{1,20}$/.test(normalized);
}

/** 電話只留數字（"0912-345-678" → "0912345678"）。 */
export function phoneDigits(raw: string | null | undefined): string {
  return (raw ?? "").replace(/\D/gu, "");
}

/** body.values 是否為 { 標題: 字串 | 字串陣列 }。 */
export function isFormValues(value: unknown): value is FormValues {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(
    (v) => typeof v === "string" || (Array.isArray(v) && v.every((x) => typeof x === "string")),
  );
}
