/**
 * 研究資料「哪些活動算這位受測者的」：名單摘要（lib/research/participants.ts）與研究匯出
 * （app/api/research/export/[kind]/route.ts）共用這一份規則，兩邊數字才對得上。
 * - 只算綁定之後：boundAt（含）起；沒有綁定時間的舊資料全算。
 * - 狀態「已退出」的人只算退出之前：withdrawnAt（不含）之前（研究者 2026-12-22 定：退出的人保留退出前紀錄）。
 * 資料庫端直接寫 SQL 的地方（participants.ts 的近 7 天使用天數）照同一個規則寫條件。
 */

export type CountWindow = {
  userId: number;
  /** 從這個時間（含）開始算；null 代表不限 */
  from: Date | null;
  /** 算到這個時間（不含）為止；null 代表不限 */
  until: Date | null;
};

export type WindowSource = {
  userId: number | null;
  boundAt: Date | null;
  status: string;
  withdrawnAt: Date | null;
};

/** 這位受測者的計算區間；還沒綁定帳號回 null。 */
export function countWindow(p: WindowSource): CountWindow | null {
  if (p.userId === null) return null;
  return { userId: p.userId, from: p.boundAt, until: p.status === "withdrawn" ? p.withdrawnAt : null };
}

type TimeRange = { gte?: Date; lt?: Date };

/** Prisma 查詢條件：這個帳號、時間欄位落在區間內（預設看 createdAt；已讀篇數看 completedAt）。 */
export function windowWhere(
  w: CountWindow,
  field: "createdAt" | "completedAt" = "createdAt",
): { userId: number; createdAt?: TimeRange; completedAt?: TimeRange } {
  const range: TimeRange = {};
  if (w.from) range.gte = w.from;
  if (w.until) range.lt = w.until;
  return Object.keys(range).length > 0 ? { userId: w.userId, [field]: range } : { userId: w.userId };
}
