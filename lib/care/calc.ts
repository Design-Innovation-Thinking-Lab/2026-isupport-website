// 錢與補助頁的長照補助試算：畫面文字與算出來的每一行。
// 文字逐字取自 docs/prototypes/care-entry-v2/index.html 的 calcHtml（長輩改成家人）；數字只用 rates.ts 的函式算，這裡沒有自己的算式。
import { copay, IDENT_OPTS, LEVELS, LTC_RATES, money, quotaOf, rangeText } from "./rates";
import { REV } from "./revisions";
import type { Ident } from "./types";

export const CALC_TEXT = {
  /** 長照需要等級的欄位名稱與「還沒評估」選項 */
  level: "長照需要等級",
  levelUnknown: "還沒評估／不知道",
  /** 等級選項前後的字：「第 3 級」 */
  levelPre: "第 ",
  levelPost: " 級",
  ident: "經濟身分",
  /** 外籍看護勾選：額度比例取自 LTC_RATES.foreignQuotaPct */
  foreign: `家裡有聘外籍看護（額度是一般的 ${LTC_RATES.foreignQuotaPct}%）`,
  /** 還沒評估時，列各等級範圍前的說明 */
  rangeHead: "還沒評估：下面是各等級的範圍。",
  rangeBody: "要先申請長照，由照管專員到家評估，才知道家人的長照需要等級。",
  /** 連到判斷題（breadboard G4：還沒評估：先確認長照能不能申請） */
  checkLink: "先確認長照能不能申請",
  /** 選了等級時的小標：「長照需要等級第 3 級」 */
  levelHead: "長照需要等級第 ",
  quota: "每月額度（照顧及專業服務）：",
  dayRange: "日間照顧全日一天，自付：",
  familyRange: "家庭托顧全日一天，自付：",
  day: "日間照顧全日一天：",
  family: "家庭托顧全日一天：",
  /** 價格與自付之間：「2,200 元，自付 352 元」 */
  copayMid: " 元，自付 ",
  homeHead: "居家服務每次（與等級無關）",
  /** 「以「一般戶（第三類）」計算，自付比例 16%。」 */
  basisPre: "以「",
  basisMid: "」計算，自付比例 ",
  basisPost: "%。",
  excludesLead: "這個試算不含",
  /** 2026-11-18 追溯表第 17 項：「不含」加長期照顧保險，拿掉版面說明句；文字與出處在 revisions.ts */
  excludes: REV.calcExcludes.text,
  insurance: REV.calcInsurance.text,
  gradeHelp:
    "長照需要等級分成第 1 級到第 8 級，由照管中心評估失能程度後決定。第 1 級是身體或心智沒有失能；第 2 級以上才能使用長照服務，級數越高，每月可用的額度越多。等級要評估後才知道。",
} as const;

/** 試算的三個條件。level 是 null 代表「還沒評估／不知道」。 */
export interface CalcInput {
  level: number | null;
  ident: Ident;
  foreign: boolean;
}

/** 算式下方「以 X 計算」用的短名稱，例如「一般戶」「一般戶（第三類）」。 */
export const identName = (ident: Ident): string => IDENT_OPTS.find((o) => o[0] === ident)![2];

/** 沒選等級：各等級的範圍；選了等級：該等級的每月額度與日照、家托全日價格與自付。 */
export function calcLines({ level, ident, foreign }: CalcInput): string[] {
  const R = LTC_RATES;
  if (level === null) {
    return [
      CALC_TEXT.quota + rangeText(LEVELS.map((l) => quotaOf(l, foreign))),
      CALC_TEXT.dayRange + rangeText(LEVELS.map((l) => copay(R.dayFull[l], ident))),
      CALC_TEXT.familyRange + rangeText(LEVELS.map((l) => copay(R.familyFull[l], ident))),
    ];
  }
  return [
    CALC_TEXT.quota + money(quotaOf(level, foreign)) + " 元",
    CALC_TEXT.day + money(R.dayFull[level]) + CALC_TEXT.copayMid + money(copay(R.dayFull[level], ident)) + " 元",
    CALC_TEXT.family + money(R.familyFull[level]) + CALC_TEXT.copayMid + money(copay(R.familyFull[level], ident)) + " 元",
  ];
}

/** 居家服務每次的單價與自付，與等級無關。 */
export function homeLines(ident: Ident): string[] {
  return LTC_RATES.home.map(([, name, price]) => `${name}：${money(price)}${CALC_TEXT.copayMid}${money(copay(price, ident))} 元`);
}
