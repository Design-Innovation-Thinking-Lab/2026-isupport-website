import type { TwIconName } from "@/components/ui/TwIcon";

/**
 * 照顧資源的 7 個目標頁（遇到的事）：照顧資源頁的入口卡與導覽列展開選單左欄共用同一份，標題與去處只寫這一處。
 * 副標沿用探索期原型 docs/prototypes/care-ux/index.html 研究者 11/18 通過的字樣；每個詞都是該目標頁上實際有的內容。
 */
export interface CareGoal {
  key: "diagnosis" | "care" | "hospital" | "money" | "wandering" | "support" | "planning";
  title: string;
  desc: string;
  href: string;
  icon: TwIconName;
}

export const CARE_GOALS: Record<CareGoal["key"], CareGoal> = {
  diagnosis: { key: "diagnosis", title: "確認是不是失智", desc: "掛哪一科、家人不肯看醫生", href: "/resources/goal/diagnosis", icon: "search" },
  care: { key: "care", title: "找人照顧家人", desc: "到家裡照顧、白天送去、住機構、外籍看護", href: "/resources/goal/care", icon: "users" },
  hospital: { key: "hospital", title: "家人正在住院", desc: "出院前請醫院協助申請長照", href: "/resources/goal/hospital", icon: "bed" },
  money: { key: "money", title: "錢與補助", desc: "補助試算、津貼、輔具", href: "/resources/goal/money", icon: "coin" },
  wandering: { key: "wandering", title: "預防走失", desc: "手鍊、指紋捺印、衛星定位器", href: "/resources/goal/wandering", icon: "pin" },
  support: { key: "support", title: "照顧者的心理支持", desc: "諮商、支持團體、關懷專線", href: "/resources/goal/support", icon: "heart" },
  planning: { key: "planning", title: "預先安排", desc: "監護宣告與財產、預立醫療、安寧", href: "/resources/goal/planning", icon: "file" },
};

/** 展開選單左欄的順序。 */
export const MENU_GOAL_ORDER: ReadonlyArray<CareGoal["key"]> = ["diagnosis", "care", "hospital", "money", "wandering", "support", "planning"];

/** 照顧資源頁「確認」之外的三組（組名是暫定文字，研究者 11/16 同意）。 */
export const CARE_GROUPS: ReadonlyArray<{ title: string; goals: ReadonlyArray<CareGoal["key"]> }> = [
  { title: "安排誰來照顧", goals: ["care", "hospital"] },
  { title: "費用與安全", goals: ["money", "wandering"] },
  { title: "照顧者自己、往後的安排", goals: ["support", "planning"] },
];
