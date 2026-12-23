/** 研究後台畫面與匯出共用的中文用語，資料庫存英文代碼，顯示一律走這裡。 */

export const STATUS_VALUES = ["enrolled", "completed", "withdrawn"] as const;
export type StatusValue = (typeof STATUS_VALUES)[number];
export const STATUS_LABEL: Record<StatusValue, string> = {
  enrolled: "收案中",
  completed: "已完成",
  withdrawn: "已退出",
};

export const OUTCOME_VALUES = ["answered", "no_answer", "rescheduled", "other"] as const;
export type OutcomeValue = (typeof OUTCOME_VALUES)[number];
export const OUTCOME_LABEL: Record<OutcomeValue, string> = {
  answered: "接通",
  no_answer: "未接",
  rescheduled: "改約",
  other: "其他",
};

export const LEARNING_EVENT_LABEL: Record<string, string> = {
  play: "開始播放",
  pause: "暫停",
  resume: "繼續播放",
  complete: "聽完",
};

export const LOGIN_METHOD_LABEL: Record<string, string> = {
  line: "LINE",
  email: "電子郵件",
  phone: "手機簡訊",
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status as StatusValue] ?? status;
}

export function outcomeLabel(outcome: string): string {
  return OUTCOME_LABEL[outcome as OutcomeValue] ?? outcome;
}

/** 記錄撰寫者的顯示名稱：信箱、手機號碼，都沒有（LINE 登入）時寫「LINE 登入用戶」。 */
export function staffLabel(
  user: { emailAddress?: string | null; phoneNumber?: string | null } | null | undefined,
): string {
  return user?.emailAddress || user?.phoneNumber || "LINE 登入用戶";
}
