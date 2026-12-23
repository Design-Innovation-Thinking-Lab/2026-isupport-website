// 判斷題的頁面層規則：從哪裡進來、哪些題要問、改答案後哪些答案作廢、回答摘要。
// 跳題與結果判定一律呼叫 flow.ts（questionSequence、resolveResult、needsDistrict），這裡不重寫判斷邏輯。
// 純函式，不碰 window；sessionStorage 的讀寫在 storage.ts。
import { needsDistrict, questionSequence, resolveResult } from "./flow";
import { DX_FROM_HOME, SKIP_Q, SUM } from "./questions";
import { cityLabel, type CityChoice } from "./region";
import type { Answers, QuestionId, ResultId } from "./types";

/** 進入判斷題的地點：home 首頁或照護資源頁（不知道從哪裡開始）、care 找人照顧、confirmed 已經確診的入口。 */
export type CheckFrom = "home" | "care" | "confirmed";

/** 頁面存的答案：居住地多一個「其他縣市」，flow.ts 的 Answers 沒有。 */
export type CheckAnswers = Omit<Answers, "city"> & { city?: CityChoice };

export interface Region {
  city?: CityChoice;
  district?: string;
}

/** 結果頁網址上的編號：只收 1～12 的整數（不收 01、1.0、空字串），其他回傳 null，頁面回 404。 */
export function parseResultId(raw: string): ResultId | null {
  const n = Number(raw);
  return Number.isInteger(n) && String(n) === raw && n >= 1 && n <= 12 ? (n as ResultId) : null;
}

export const parseFrom =(v: string | null | undefined): CheckFrom => (v === "care" || v === "confirmed" ? v : "home");

/** 從「已確診」那一邊進來：確診題由首頁代答。 */
export const dxPrefilled = (from: CheckFrom): boolean => from === "care" || from === "confirmed";

/** 交給 flow.ts 的答案：居住地「其他縣市」不是 CityCode，拿掉（flow.ts 的判斷用不到縣市）。 */
export function toFlow(a: CheckAnswers, from: CheckFrom): Answers {
  const { city, ...rest } = a;
  const flow: Answers = { ...rest };
  if (city === "taipei" || city === "newtaipei") flow.city = city;
  if (dxPrefilled(from)) flow.dx = "confirmed";
  return flow;
}

/** 目前答案下的結果列號。 */
export const resultOf = (a: CheckAnswers, from: CheckFrom): ResultId => resolveResult(toFlow(a, from));

/**
 * 要問的題目：呼叫 flow.ts 的 questionSequence 後，
 * (1) 從已確診進來時濾掉確診題（由 toFlow 代答）；
 * (2) 這次瀏覽已選過地區、而且結果不需要行政區（或行政區也選過了）時，居住地題不再問（breadboard Q6）。
 */
export function askedQuestions(a: CheckAnswers, from: CheckFrom, region: Region = {}): QuestionId[] {
  const flow = toFlow(a, from);
  let seq = questionSequence(flow);
  if (dxPrefilled(from)) seq = seq.filter((q) => q !== "dx");
  if (seq.includes("city") && region.city && (region.city === "other" || !needsDistrict(flow) || !!region.district)) seq = seq.filter((q) => q !== "city");
  return seq;
}

/** 把地區帶入答案：已選過的地區就是居住地的答案。 */
export function withRegion(a: CheckAnswers, region: Region): CheckAnswers {
  if (!region.city || a.city) return a;
  return { ...a, city: region.city, ...(region.district ? { district: region.district } : {}) };
}

/** 改答案之後，因跳題不再經過的題目，原本的答案作廢。居住地與行政區跟著地區走，不作廢。 */
export function pruneAnswers(a: CheckAnswers, from: CheckFrom, region: Region = {}): CheckAnswers {
  const on = new Set<QuestionId>(askedQuestions(a, from, region));
  const out: CheckAnswers = { ...a };
  for (const q of ["stage", "life", "inpatient", "elder"] as const) if (!on.has(q)) delete out[q];
  if (!dxPrefilled(from) && !on.has("dx")) delete out.dx;
  if (dxPrefilled(from)) delete out.dx;
  return out;
}

/** 這一題有沒有答案（跳過的題目是空字串或空陣列，算沒有答案）。 */
export function answered(a: CheckAnswers, q: QuestionId): boolean {
  const v = a[q === "city" ? "city" : q];
  return Array.isArray(v) ? v.length > 0 : !!v;
}

/** 下一個還沒問過（答案是 undefined）的題目；沒有就是 undefined，可以看結果。 */
export function nextUnasked(a: CheckAnswers, from: CheckFrom, region: Region = {}): QuestionId | undefined {
  const full = withRegion(a, region);
  // 結果要列附近單位（R3、R4、R10）而雙北還沒選行政區時，居住地題也算沒答完（breadboard 待決 9：只補問行政區）
  const needDistrict = !!full.city && full.city !== "other" && !full.district && needsDistrict(toFlow(full, from));
  return askedQuestions(full, from, region).find((q) => (q !== "city" ? a[q] === undefined : full.city === undefined || needDistrict));
}

export interface SummaryItem {
  q: QuestionId;
  text: string;
  /** 跳過、沒有答案，可以補答 */
  skipped?: boolean;
  /** 首頁代答，不能改 */
  locked?: boolean;
}

/** 回答摘要：依出現的題目列出答案；跳過的題目顯示「未回答」並可補答；首頁代答的確診題不能改。 */
export function summaryItems(a: CheckAnswers, from: CheckFrom, region: Region = {}): SummaryItem[] {
  const full = withRegion(a, region);
  const out: SummaryItem[] = [];
  if (dxPrefilled(from)) out.push({ q: "dx", text: DX_FROM_HOME, locked: true });
  for (const q of askedQuestions(full, from, region).concat(region.city ? (["city"] as QuestionId[]) : [])) {
    if (out.some((i) => i.q === q)) continue;
    if (q === "city") {
      if (full.city) out.push({ q, text: cityLabel(full.city) + (full.city !== "other" && full.district ? full.district : "") });
      continue;
    }
    if (a[q] === undefined) continue;
    if (!answered(a, q)) {
      const label = SKIP_Q[q];
      if (label) out.push({ q, text: label + "：未回答", skipped: true });
      continue;
    }
    out.push({ q, text: q === "elder" ? (a.elder ?? []).map((v) => SUM.elder[v]).join("、") : (SUM[q as Exclude<QuestionId, "elder" | "city">] as Record<string, string>)[a[q] as string] });
  }
  return out;
}
