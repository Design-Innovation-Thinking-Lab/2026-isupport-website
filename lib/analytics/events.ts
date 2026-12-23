import { sendGAEvent } from "@next/third-parties/google";

/**
 * GA4 自訂事件的唯一出口（規格 analytics-key-events）。
 * 每個事件只收這裡列出的參數鍵，其他鍵一律丟掉；值只收字串與數字。
 * 不送姓名、電話、email、帳號 ID、研究編號或使用者自己打的文字。
 */
export const EVENT_PARAMS = {
  click_call: ["category", "page"],
  click_apply: ["service", "city", "page"],
  check_start: [],
  check_result: ["result"],
  region_change: ["city"],
  login: ["method"],
  sign_up: ["method"],
  join_complete: [],
  guide_play: ["lesson_id"],
  guide_complete: ["lesson_id"],
} as const satisfies Record<string, readonly string[]>;

export type GaEventName = keyof typeof EVENT_PARAMS;
type ParamsOf<E extends GaEventName> = Partial<Record<(typeof EVENT_PARAMS)[E][number], string | number>>;

function enabled(): boolean {
  return typeof window !== "undefined" && Boolean(process.env.NEXT_PUBLIC_GA_ID);
}

/** 只留下這個事件允許的參數鍵（測試用也匯出）。 */
export function pickParams(name: GaEventName, params: Record<string, unknown> = {}): Record<string, string | number> {
  const allowed: readonly string[] = EVENT_PARAMS[name];
  const out: Record<string, string | number> = {};
  for (const key of allowed) {
    const v = params[key];
    if (typeof v === "string" || (typeof v === "number" && Number.isFinite(v))) out[key] = v;
  }
  return out;
}

export function trackEvent<E extends GaEventName>(name: E, params?: ParamsOf<E>): void {
  if (!enabled()) return;
  try {
    sendGAEvent("event", name, pickParams(name, params as Record<string, unknown>));
  } catch {
    // 分析失敗不影響頁面
  }
}

/** 登入者的使用者屬性：是不是研究受測者（不帶編號）。 */
export function setParticipantProperty(isParticipant: boolean): void {
  if (!enabled()) return;
  try {
    sendGAEvent("set", "user_properties", { participant: isParticipant ? "yes" : "no" });
  } catch {
    // 分析失敗不影響頁面
  }
}

/** 目前路徑（不含查詢字串），給 page 參數用。 */
export function currentPage(): string {
  return typeof window === "undefined" ? "" : window.location.pathname;
}

/** 撥打電話的類別：連結有 data-ga-category 就用它，撥 1966 是 "1966"，其他 "other"。 */
export function callCategory(href: string, dataCategory?: string | null): string {
  if (dataCategory) return dataCategory;
  const digits = href.replace(/^tel:/i, "").replace(/\D/g, "");
  return digits === "1966" ? "1966" : "other";
}
