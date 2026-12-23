// 長照補助試算：金額、自付比例與純函式。數字逐字複製自 docs/prototypes/care-entry-v2/index.html。
import type { Ident, LtcRates } from "./types";

/* ===== 長照服務細項與補助試算（研究者 2026-11-08，內容正本：docs/長照服務細項_白話介紹與試算_草稿_2026-11-08.md） =====
   LTC_RATES：試算用的全部金額與比例，只放草稿裡的數字。
   出處：長照服務細項草稿表 2-x；之後改讀 data/collection/tables/
   表 2-1 每月額度；表 2-2 自付比例（附表五，照顧及專業服務）；表 2-4 日間照顧、家庭托顧全日單價；表 2-5 居家常用單價；
   外看家庭額度 30%：辦法第 10 條（草稿 2.6 節決定 3）。 */
export const LTC_RATES: LtcRates = {
  source: "出處：長照服務細項草稿表 2-x；之後改讀 data/collection/tables/",
  /* 表 2-2（附表五，辦法第 14 條身分別）：第一類（列冊低收入戶、中低收入戶）0、第二類（領中低收入老人生活津貼第二款或身障生活補助）5、第三類（一般戶）16 */
  copayPct: { class1: 0, class2: 5, class3: 16 },
  /* 表 2-1：照顧及專業服務每月額度 */
  quota: { 2: 10020, 3: 15460, 4: 18580, 5: 24100, 6: 28070, 7: 32090, 8: 36180 },
  foreignQuotaPct: 30,
  /* 表 2-4：全日單價（含自付） */
  dayFull: { 2: 675, 3: 840, 4: 920, 5: 1045, 6: 1130, 7: 1210, 8: 1285 },
  familyFull: { 2: 625, 3: 760, 4: 785, 5: 880, 6: 960, 7: 980, 8: 1040 },
  /* 表 2-5：居家常用項目，每次單價 */
  home: [["BA01", "基本身體清潔", 260], ["BA05", "餐食照顧", 310], ["BA07", "協助沐浴及洗頭", 325], ["BA14", "陪同就醫", 685]],
};
export const LEVELS = [2, 3, 4, 5, 6, 7, 8] as const;
/* 選項文字照辦法第 14 條改成照顧者看得懂的說法；第三個欄位是算式下方「以 X 計算」用的短名稱 */
export const IDENT_OPTS: readonly (readonly [Ident, string, string])[] = [["unknown", "不知道", "一般戶"], ["class1", "家裡是低收入戶或中低收入戶（第一類，自付 0）", "低收入戶、中低收入戶（第一類）"],
  ["class2", "家人領中低收入老人生活津貼或身心障礙者生活補助（第二類）", "領津貼或身障生活補助者（第二類）"], ["class3", "以上都不是（一般戶，第三類）", "一般戶（第三類）"]];
export const IDENT_NOTE = "領津貼的人有一部分屬第一類、不用付，實際以照管中心認定為準。";

/** 經濟身分的自付比例（%）；不知道身分就用一般戶（草稿 2.6 節決定 2）。 */
export const identPct = (ident: Ident): number => LTC_RATES.copayPct[ident === "unknown" ? "class3" : ident];

/** 單次自付金額：小數點後無條件捨去（附表五備註）；用整數運算避免浮點誤差。 */
export const copay = (price: number, ident: Ident): number => Math.floor((price * identPct(ident)) / 100);

/** 千分位，例如 10020 → "10,020"。 */
export const money = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** 每月額度（照顧及專業服務）；家裡有外籍看護時是一般額度的 30%，小數點後捨去。 */
export const quotaOf = (lv: number, foreign: boolean): number =>
  foreign ? Math.floor((LTC_RATES.quota[lv] * LTC_RATES.foreignQuotaPct) / 100) : LTC_RATES.quota[lv];

/** 一串金額的範圍字串，例如「108～205 元」。 */
export const rangeText = (nums: readonly number[]): string => `${money(Math.min(...nums))}～${money(Math.max(...nums))} 元`;
