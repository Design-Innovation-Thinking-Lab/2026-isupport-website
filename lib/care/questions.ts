// 判斷題的題目文字：逐字取自 docs/prototypes/care-entry-v2/index.html 的 QS、SUM、SKIP_Q。
// 唯一的差別：給照顧者看的「長輩」依研究者 2026-11-09 的決定改成「家人」（verbatim.test.ts 會比對）。
// 題目的跳法與結果判定在 flow.ts，這裡只放文字。
import type { QuestionId } from "./types";

export interface QuestionDef {
  /** 這題在回答摘要裡的分類名稱 */
  section: string;
  title: string;
  /** 單選或複選的選項：[代號, 畫面文字]；居住地題用下拉選單，沒有這一欄 */
  opts?: ReadonlyArray<readonly [string, string]>;
  multi?: boolean;
  hint?: string;
  /** 不能跳過 */
  noSkip?: boolean;
  /** 題目下方的一句背景說明 */
  fact: string;
  select?: boolean;
}

export const QS: Record<QuestionId, QuestionDef> = {
  stage: {
    section: "目前進度",
    title: "目前進行到哪一步？",
    opts: [["none", "還沒申請長照"], ["waiting", "已申請，在等評估"], ["cm", "已經有個管師"], ["unsure", "不確定"]],
    fact: "申請長照後，照管專員會到家裡評估，評估後才知道能用哪些服務。",
  },
  dx: {
    section: "確診狀況",
    title: "家人有沒有確診失智？",
    opts: [["confirmed", "已確診"], ["suspect", "還沒確診，但懷疑"], ["unsure", "不確定"], ["none", "沒有懷疑"]],
    fact: "",
  },
  life: {
    section: "日常生活",
    title: "洗澡、穿衣、上廁所、走路，家人需要別人幫忙嗎？",
    opts: [["most", "大部分需要"], ["some", "有些需要"], ["rarely", "幾乎不用"], ["unsure", "不確定"]],
    fact: "",
  },
  inpatient: {
    section: "住院",
    title: "家人現在住院中嗎？",
    noSkip: true,
    opts: [["yes", "是"], ["no", "否"]],
    fact: "",
  },
  elder: {
    section: "家人條件",
    title: "家人符合哪些條件？",
    multi: true,
    hint: "可以複選。",
    opts: [["age65", "65 歲以上"], ["indigenous", "原住民，55 歲以上"], ["cert", "領有身心障礙證明"], ["none", "都不是"], ["unsure", "不確定"]],
    fact: "長照服務的對象包含 65 歲以上、原住民 55 歲以上、領有身心障礙證明者，以及失智症者。",
  },
  city: {
    section: "居住地",
    title: "住在哪個縣市？",
    select: true,
    noSkip: true,
    fact: "雙北的長照申請、電話與單位名單各不相同。",
  },
};

/** 回答摘要的文字（居住地用縣市名稱，不在這裡）。 */
export const SUM = {
  stage: { none: "還沒申請長照", waiting: "已申請、在等評估", cm: "已經有個管師", unsure: "不確定進行到哪一步" },
  dx: { confirmed: "已確診失智", suspect: "懷疑失智、還沒確診", unsure: "不確定有沒有確診", none: "沒有懷疑失智" },
  life: { most: "日常生活大部分需要人幫忙", some: "日常生活有些需要人幫忙", rarely: "日常生活幾乎不用人幫忙", unsure: "不確定日常生活需不需要人幫忙" },
  inpatient: { yes: "目前住院中", no: "目前沒有住院" },
  elder: { age65: "家人 65 歲以上", indigenous: "家人是原住民、55 歲以上", cert: "家人領有身心障礙證明", none: "家人不屬於這幾種身分", unsure: "不確定家人符合哪些條件" },
} as const;

/** 跳過的題目在回答摘要裡顯示「分類：未回答」。 */
export const SKIP_Q: Partial<Record<QuestionId, string>> = { stage: "目前進度", dx: "確診狀況", life: "日常生活", elder: "家人條件" };

/**
 * 從首頁選了「已確診」（經找人照顧或錢與補助進來）時，確診題由首頁代答，回答摘要寫這句，不能改。
 * 文字來自 docs/pages/care-entry/1_breadboard.md 的「結果頁共同區塊」與線框 R8。
 */
export const DX_FROM_HOME = "已確診（在首頁選的）";
