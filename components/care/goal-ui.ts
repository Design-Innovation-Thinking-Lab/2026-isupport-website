import type { TwIconName } from "@/components/ui/TwIcon";
import { TOC_KEYS } from "@/lib/care/guide-ui";

// 8 個目標頁的呈現設定（圖示、本頁目錄的重點句）。只管畫面，不放任何要給照顧者讀的事實句以外的內容。
// 重點句只有外籍看護頁有（探索期原型 docs/prototypes/care-ux/index.html 研究者 11/16 選定的 D 版目錄）；
// 句子與官方原文放在 lib/care/guide-ui.ts 的 TOC_KEYS，guides.test.ts 核對。
// 其他頁的目錄只放區塊標題，沒有現成短句就不寫（研究者 11/18 指示）。

/** 本頁目錄與頂部進度條的一個項目。k 裡用 *…* 標出要加粗放大的數字。 */
export interface TocItem {
  id: string;
  title: string;
  k?: string;
  /** 「另外」那一組：不編號，目錄裡排成細框列 */
  extra?: boolean;
}

/** 說明卡頁（外籍看護、心理支持、預先安排）每個區塊的圖示：頁鍵（idPrefix）→ 區塊 id → 圖示。 */
export const GUIDE_ICON: Record<string, Record<string, TwIconName>> = {
  foreign: { who: "check", how: "steps", wait: "clock", fee: "coin", bridge: "glass", faq: "ask" },
  support: { call: "ask", counsel: "heart", group: "users" },
  planning: { acp: "file", hospice: "heart", court: "check", intended: "users", trust: "coin" },
  dx: { which: "search", refuse: "users", line: "ask" },
};

/** 外籍看護頁的目錄：每步一句重點，最後兩項放「另外」。 */
export const GUIDE_TOC: Record<string, { ordered?: boolean; label?: string; k?: Record<string, string>; extra?: readonly string[] }> = {
  foreign: {
    ordered: true,
    label: "照申請順序看",
    k: Object.fromEntries(Object.entries(TOC_KEYS.foreign).map(([id, l]) => [id, l.text])),
    extra: ["bridge", "faq"],
  },
};

/** 一頁目錄與進度條的頂部固定高度（px），錨點跳轉要把它與導覽列都留出來。 */
export const PROGRESS_BAR_H = 56;
