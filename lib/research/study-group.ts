import { addCalendarMonths, taipeiDateKey } from "./time";

/** 受測者組別：資料庫存英文代碼，畫面與匯出走這裡。未設定（null）視同介入組計算使用天數。 */
export const STUDY_GROUP_VALUES = ["intervention", "waitlist"] as const;
export type StudyGroupValue = (typeof STUDY_GROUP_VALUES)[number];

export const STUDY_GROUP_LABEL: Record<StudyGroupValue, string> = {
  intervention: "介入組",
  waitlist: "等待組",
};

export function studyGroupLabel(group: string | null | undefined): string {
  return STUDY_GROUP_LABEL[group as StudyGroupValue] ?? "未設定";
}

/** 等待組在收案後幾個曆月開始使用。 */
export const WAITLIST_DELAY_MONTHS = 1;

/**
 * 等待組使用開始日的預設值：收案日（前測表單送出日，沒有就用匯入日，台北日期）加一個曆月。
 * 月底超出取該月最後一天（1/31 → 2/28）。
 */
export function defaultWaitlistStart(p: { formSubmittedAt: Date | null; importedAt: Date }): string {
  return addCalendarMonths(taipeiDateKey(p.formSubmittedAt ?? p.importedAt), WAITLIST_DELAY_MONTHS);
}
