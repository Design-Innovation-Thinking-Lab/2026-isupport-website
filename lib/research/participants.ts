import { db } from "@/lib/db";
import { countWindow, windowWhere, type CountWindow } from "./count-window";
import { dateColumnToKey, daysBetweenKeys, taipeiDateKey, taipeiMidnight, taipeiMidnightOfKey, DAY_MS } from "./time";
import type { StudyGroupValue } from "./study-group";

/**
 * 研究後台的受測者查詢：名單每列的統計，以及「今天要做」四組待辦。
 * 受測者預估 50 人以內，每次用數個彙總查詢組出來，不做快取。
 */

/** 超過幾天沒上線算「很久沒上線」。 */
export const INACTIVE_DAYS = 7;

/** 「近 N 天使用天數」的視窗：含今天，往前共 7 個台北日期。 */
export const ACTIVE_DAYS_WINDOW = 7;
/** 研究規則：每週至少使用兩天；少於這個天數先由助理提醒。 */
export const MIN_ACTIVE_DAYS = 2;

export type ParticipantRow = {
  id: number;
  studyId: string;
  fullName: string | null;
  contactPhone: string | null;
  bound: boolean;
  boundAt: Date | null;
  status: string;
  /** 狀態改成「已退出」的時間；不是已退出為 null */
  withdrawnAt: Date | null;
  /**
   * 以下三個統計和研究匯出用同一個計算區間（lib/research/count-window.ts）：綁定之後、退出之前。
   * LearningProgress.status 為 completed、完成時間在區間內的筆數
   */
  completedLessons: number;
  /** 路徑為 /resources 或以 /resources/ 開頭、時間在區間內、去重後的頁數 */
  resourcePagesViewed: number;
  /** PageView、LoginEvent、LearningEvent 三者在區間內最晚的時間 */
  lastActivityAt: Date | null;
  /**
   * 近 7 天（含今天，台北日期）有活動的不同日期數。「有活動」= PageView、LoginEvent、LearningEvent
   * 任一筆，且發生在使用開始日（含）之後。未綁定、或等待組還沒到開始日時為 null。
   */
  activeDaysLast7: number | null;
  /** 組別，助理在詳細頁設定；null 代表還沒設定（使用天數視同介入組計算） */
  studyGroup: StudyGroupValue | null;
  /** 等待組設定的使用開始日（台北日期 YYYY-MM-DD）；非等待組為 null */
  usageStartOn: string | null;
  /**
   * 實際用來計算的使用開始日（台北日期）：介入組與未設組別 = 綁定日；等待組 = usageStartOn，
   * 但綁定日比它晚就用綁定日。未綁定為 null。
   */
  usageStartKey: string | null;
  /** 已綁定、等待組還沒到使用開始日（今天早於開始日） */
  usageWaiting: boolean;
  /** 使用開始日起算已滿 7 天（開始日當天是第 1 天），才拿使用天數判斷是否不足 */
  usageJudged: boolean;
  /** 等待組：綁定後到使用開始日前一天之間有活動的台北日期數（提前使用）；其他為 0 */
  earlyUseDays: number;
  /** 最近一筆電話紀錄的聯絡時間 */
  lastContactAt: Date | null;
  /** 最近一筆電話紀錄設定的下次聯絡日（較新的紀錄沒填就是 null） */
  nextContactAt: Date | null;
  posttestOpenedAt: Date | null;
  posttestDoneAt: Date | null;
  /** 研究助理的備註 */
  note: string | null;
  /** 系統寫的標記（例如「編號重複」），和助理備註分開存 */
  systemNote: string | null;
  formSubmittedAt: Date | null;
  importedAt: Date;
};

export type FollowUps = {
  /** 最近一筆電話紀錄的下次聯絡日是今天（台北）或更早 */
  callsDue: ParticipantRow[];
  /** 已匯入、還沒綁定帳號 */
  notBound: ParticipantRow[];
  /** 已綁定、收案中、不在等待期，超過 7 天沒上線（或使用開始後超過 7 天都沒上線過） */
  inactive: ParticipantRow[];
  /** 已綁定、收案中，使用滿 7 天，近 7 天使用天數少於 2 天 */
  lowUsage: ParticipantRow[];
};

function isResourcePath(path: string): boolean {
  return path === "/resources" || path.startsWith("/resources/");
}


type Activity = {
  completedLessons: Map<number, number>;
  resourcePaths: Map<number, Set<string>>;
  lastActivity: Map<number, Date>;
  /** userId → 近 7 天有活動的日期數（沒有活動的人不在 map 裡） */
  activeDays: Map<number, number>;
  /** userId → 等待組在開始日之前有活動的日期數（沒有的人不在 map 裡） */
  earlyUseDays: Map<number, number>;
};

/**
 * 使用開始日（台北日期）。介入組與未設組別 = 綁定日（沒有綁定時間就用匯入日）；
 * 等待組 = 助理設定的開始日，但綁定日比它晚就用綁定日。
 */
export function effectiveUsageStart(p: {
  studyGroup: StudyGroupValue | null;
  usageStartOn: string | null;
  boundAt: Date | null;
  importedAt: Date;
}): string {
  const boundKey = taipeiDateKey(p.boundAt ?? p.importedAt);
  return p.studyGroup === "waitlist" && p.usageStartOn && p.usageStartOn > boundKey ? p.usageStartOn : boundKey;
}

/** 今天是使用開始日起算的第幾天（開始日當天 = 1；開始日之前 <= 0）。 */
export function usageDayNumber(startKey: string, now: Date): number {
  return daysBetweenKeys(startKey, taipeiDateKey(now)) + 1;
}


/** 視窗最早的台北日期（含今天共 ACTIVE_DAYS_WINDOW 天）與對應的時間點（該日台北 00:00）。 */
export function activeDaysWindow(now: Date): { startKey: string; endKey: string; since: Date } {
  const endKey = taipeiDateKey(now);
  const [y, m, d] = endKey.split("-").map(Number);
  const since = taipeiMidnight(y, m, d - (ACTIVE_DAYS_WINDOW - 1));
  return { startKey: taipeiDateKey(since), endKey, since };
}

/**
 * 把「使用者＋台北日期」去重後的列算成每人的天數，只數落在視窗內的日期。
 * 日期字串是資料庫端以台北時間算好的 YYYY-MM-DD。
 */
export function countActiveDays(
  rows: { userId: number; day: string }[],
  now: Date,
): Map<number, number> {
  const { startKey, endKey } = activeDaysWindow(now);
  const days = new Map<number, Set<string>>();
  for (const { userId, day } of rows) {
    if (day < startKey || day > endKey) continue;
    const set = days.get(userId) ?? new Set<string>();
    set.add(day);
    days.set(userId, set);
  }
  return new Map([...days].map(([userId, set]) => [userId, set.size]));
}

/**
 * 一次查詢取得近 7 天每位已綁定受測者有活動的台北日期（去重）。
 * 來源與「最後上線」相同（page_views、login_events、learning_events），計算區間和名單其他統計、研究匯出相同
 * （lib/research/count-window.ts：bound_at 起，為空時全算；已退出的人只算 withdrawn_at 之前）；
 * 等待組另外只算使用開始日（含）之後的日期。
 * created_at 是不帶時區的 UTC 時間，先當 UTC 再轉台北。
 */
async function loadActiveDays(userIds: number[], now: Date): Promise<Map<number, number>> {
  if (userIds.length === 0) return new Map();
  const { since } = activeDaysWindow(now);
  const rows = await db.$queryRaw<{ user_id: number; day: string }[]>`
    SELECT DISTINCT e.user_id, to_char(d.day, 'YYYY-MM-DD') AS day
    FROM (
      SELECT user_id, created_at FROM page_views WHERE created_at >= ${since} AND user_id = ANY(${userIds}::int[])
      UNION ALL
      SELECT user_id, created_at FROM login_events WHERE created_at >= ${since} AND user_id = ANY(${userIds}::int[])
      UNION ALL
      SELECT user_id, created_at FROM learning_events WHERE created_at >= ${since} AND user_id = ANY(${userIds}::int[])
    ) e
    JOIN participants p ON p.user_id = e.user_id AND (p.bound_at IS NULL OR e.created_at >= p.bound_at)
      AND (p.status <> 'withdrawn' OR p.withdrawn_at IS NULL OR e.created_at < p.withdrawn_at)
    CROSS JOIN LATERAL (SELECT ((e.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Taipei')::date AS day) d
    WHERE p.study_group IS DISTINCT FROM 'waitlist' OR p.usage_start_on IS NULL OR d.day >= p.usage_start_on
  `;
  return countActiveDays(rows.map((r) => ({ userId: r.user_id, day: r.day })), now);
}

/**
 * 等待組在使用開始日之前（綁定之後）有活動的台北日期數，一次查詢、不限 7 天視窗。
 * 只查等待組且有設開始日的人，沒有這樣的人時不會呼叫。
 */
async function loadEarlyUseDays(userIds: number[]): Promise<Map<number, number>> {
  const rows = await db.$queryRaw<{ user_id: number; days: number }[]>`
    SELECT e.user_id, COUNT(DISTINCT d.day)::int AS days
    FROM (
      SELECT user_id, created_at FROM page_views WHERE user_id = ANY(${userIds}::int[])
      UNION ALL
      SELECT user_id, created_at FROM login_events WHERE user_id = ANY(${userIds}::int[])
      UNION ALL
      SELECT user_id, created_at FROM learning_events WHERE user_id = ANY(${userIds}::int[])
    ) e
    JOIN participants p ON p.user_id = e.user_id
      AND p.study_group = 'waitlist' AND p.usage_start_on IS NOT NULL
      AND (p.bound_at IS NULL OR e.created_at >= p.bound_at)
      AND (p.status <> 'withdrawn' OR p.withdrawn_at IS NULL OR e.created_at < p.withdrawn_at)
    CROSS JOIN LATERAL (SELECT ((e.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Taipei')::date AS day) d
    WHERE d.day < p.usage_start_on
    GROUP BY e.user_id
  `;
  return new Map(rows.map((r) => [r.user_id, Number(r.days)]));
}

function bump(map: Map<number, Date>, userId: number, at: Date | null | undefined) {
  if (!at) return;
  const prev = map.get(userId);
  if (!prev || at.getTime() > prev.getTime()) map.set(userId, at);
}

async function loadActivity(windows: CountWindow[], waitlistUserIds: number[], now: Date): Promise<Activity> {
  const activity: Activity = {
    completedLessons: new Map(),
    resourcePaths: new Map(),
    lastActivity: new Map(),
    activeDays: new Map(),
    earlyUseDays: new Map(),
  };
  if (windows.length === 0) return activity;
  const userIds = windows.map((w) => w.userId);
  // 每人只算自己的計算區間（綁定之後、退出之前），和研究匯出同一個規則
  const where = { OR: windows.map((w) => windowWhere(w)) };

  const [pageViews, logins, learningEvents, completed, activeDays, earlyUseDays] = await Promise.all([
    db.pageView.groupBy({ by: ["userId", "path"], where, _max: { createdAt: true } }),
    db.loginEvent.groupBy({ by: ["userId"], where, _max: { createdAt: true } }),
    db.learningEvent.groupBy({ by: ["userId"], where, _max: { createdAt: true } }),
    db.learningProgress.groupBy({
      by: ["userId"],
      where: { status: "completed", OR: windows.map((w) => windowWhere(w, "completedAt")) },
      _count: { _all: true },
    }),
    loadActiveDays(userIds, now),
    waitlistUserIds.length > 0 ? loadEarlyUseDays(waitlistUserIds) : Promise.resolve(new Map<number, number>()),
  ]);
  activity.activeDays = activeDays;
  activity.earlyUseDays = earlyUseDays;

  for (const row of pageViews) {
    bump(activity.lastActivity, row.userId, row._max.createdAt);
    if (isResourcePath(row.path)) {
      const set = activity.resourcePaths.get(row.userId) ?? new Set<string>();
      set.add(row.path);
      activity.resourcePaths.set(row.userId, set);
    }
  }
  for (const row of logins) bump(activity.lastActivity, row.userId, row._max.createdAt);
  for (const row of learningEvents) bump(activity.lastActivity, row.userId, row._max.createdAt);
  for (const row of completed) activity.completedLessons.set(row.userId, row._count._all);
  return activity;
}

type ParticipantRecord = {
  id: number;
  studyId: string;
  userId: number | null;
  fullName: string | null;
  contactPhone: string | null;
  status: string;
  withdrawnAt: Date | null;
  note: string | null;
  systemNote: string | null;
  importedAt: Date;
  formSubmittedAt: Date | null;
  boundAt: Date | null;
  posttestOpenedAt: Date | null;
  posttestDoneAt: Date | null;
  studyGroup: StudyGroupValue | null;
  /** 資料庫 DATE 欄位，Prisma 讀出為 UTC 午夜的 Date */
  usageStartOn: Date | null;
  contactLogs: { contactedAt: Date; nextContactAt: Date | null }[];
};

function toRow(p: ParticipantRecord, activity: Activity, now: Date): ParticipantRow {
  const userId = p.userId;
  const lastLog = p.contactLogs[0] ?? null;
  const usageStartOn = p.studyGroup === "waitlist" && p.usageStartOn ? dateColumnToKey(p.usageStartOn) : null;
  const startKey =
    userId === null
      ? null
      : effectiveUsageStart({ studyGroup: p.studyGroup, usageStartOn, boundAt: p.boundAt, importedAt: p.importedAt });
  const dayNumber = startKey === null ? 0 : usageDayNumber(startKey, now);
  const waiting = startKey !== null && dayNumber < 1;
  return {
    id: p.id,
    studyId: p.studyId,
    fullName: p.fullName,
    contactPhone: p.contactPhone,
    bound: userId !== null,
    boundAt: p.boundAt,
    status: p.status,
    withdrawnAt: p.withdrawnAt,
    completedLessons: userId === null ? 0 : (activity.completedLessons.get(userId) ?? 0),
    resourcePagesViewed: userId === null ? 0 : (activity.resourcePaths.get(userId)?.size ?? 0),
    lastActivityAt: userId === null ? null : (activity.lastActivity.get(userId) ?? null),
    activeDaysLast7: userId === null || waiting ? null : (activity.activeDays.get(userId) ?? 0),
    studyGroup: p.studyGroup,
    usageStartOn,
    usageStartKey: startKey,
    usageWaiting: waiting,
    usageJudged: startKey !== null && dayNumber >= ACTIVE_DAYS_WINDOW,
    earlyUseDays: userId === null ? 0 : (activity.earlyUseDays.get(userId) ?? 0),
    lastContactAt: lastLog?.contactedAt ?? null,
    nextContactAt: lastLog?.nextContactAt ?? null,
    posttestOpenedAt: p.posttestOpenedAt,
    posttestDoneAt: p.posttestDoneAt,
    note: p.note,
    systemNote: p.systemNote,
    formSubmittedAt: p.formSubmittedAt,
    importedAt: p.importedAt,
  };
}

/** 最近一筆電話紀錄：聯絡時間新的在前，同時間以較晚建立的為準。 */
const LATEST_LOG = {
  orderBy: [{ contactedAt: "desc" as const }, { id: "desc" as const }],
  take: 1,
  select: { contactedAt: true, nextContactAt: true },
};

/** 研究編號自然排序（F2 排在 F10 前面）。 */
function byStudyId(a: { studyId: string }, b: { studyId: string }): number {
  return a.studyId.localeCompare(b.studyId, "en", { numeric: true });
}

/** 名單每一列：基本資料加上進度、上線與電話紀錄統計。 */
export async function getParticipantRows(now: Date = new Date()): Promise<ParticipantRow[]> {
  const participants = await db.participant.findMany({ include: { contactLogs: LATEST_LOG } });
  const activity = await loadActivity(windowsOf(participants), waitlistUserIds(participants), now);
  return participants.map((p) => toRow(p, activity, now)).sort(byStudyId);
}

/** 已綁定的人各自的計算區間（未綁定的人沒有）。 */
function windowsOf(participants: Parameters<typeof countWindow>[0][]): CountWindow[] {
  return participants.flatMap((p) => {
    const w = countWindow(p);
    return w ? [w] : [];
  });
}

/** 等待組且有設開始日的已綁定使用者，才需要查「等待期提前使用」。 */
function waitlistUserIds(participants: { userId: number | null; studyGroup: string | null; usageStartOn: Date | null }[]) {
  return participants.flatMap((p) =>
    p.userId !== null && p.studyGroup === "waitlist" && p.usageStartOn ? [p.userId] : [],
  );
}

/**
 * 判斷「超過 7 天沒上線」的基準時間：最後活動時間，沒有活動就用綁定時間；
 * 等待組的使用開始日比它晚時，從開始日當天台北 00:00 起算。
 */
export function idleSince(r: Pick<ParticipantRow, "lastActivityAt" | "boundAt" | "importedAt" | "usageStartKey">): Date {
  const base = r.lastActivityAt ?? r.boundAt ?? r.importedAt;
  const floor = r.usageStartKey ? taipeiMidnightOfKey(r.usageStartKey) : null;
  return floor && floor.getTime() > base.getTime() ? floor : base;
}

/** 已綁定、不在等待期，距離 idleSince 超過 INACTIVE_DAYS 天。 */
export function isIdle(r: ParticipantRow, now: Date): boolean {
  return r.bound && !r.usageWaiting && now.getTime() - idleSince(r).getTime() > INACTIVE_DAYS * DAY_MS;
}

/** 由已算好的名單分出三組待辦，「今天」以台北日期計算。 */
export function buildFollowUps(rows: ParticipantRow[], now: Date): FollowUps {
  const today = taipeiDateKey(now);

  const callsDue = rows.filter((r) => r.nextContactAt !== null && taipeiDateKey(r.nextContactAt) <= today);
  const notBound = rows.filter((r) => !r.bound);
  // 沒有任何活動時，從綁定那天起算；等待組在開始日之前不算
  const inactive = rows.filter((r) => r.status === "enrolled" && isIdle(r, now));
  const lowUsage = rows.filter(isLowUsage);
  return { callsDue, notBound, inactive, lowUsage };
}

/** 已綁定、收案中、使用滿 7 天（等待組從開始日起算），近 7 天使用天數少於 MIN_ACTIVE_DAYS。 */
export function isLowUsage(
  r: Pick<ParticipantRow, "bound" | "status" | "activeDaysLast7" | "usageJudged">,
): boolean {
  return (
    r.bound &&
    r.status === "enrolled" &&
    r.usageJudged &&
    r.activeDaysLast7 !== null &&
    r.activeDaysLast7 < MIN_ACTIVE_DAYS
  );
}

/** 今天要做的四組待辦（打電話、尚未綁定、7 天沒上線、近 7 天用不到 2 天）。 */
export async function getFollowUps(now: Date): Promise<FollowUps> {
  return buildFollowUps(await getParticipantRows(now), now);
}

export type ParticipantDetail = {
  row: ParticipantRow;
  /** 前測表單全部答案，題目標題為 key，唯讀顯示 */
  formData: Record<string, unknown> | null;
  contactLogs: {
    id: number;
    contactedAt: Date;
    outcome: string;
    content: string | null;
    nextContactAt: Date | null;
    createdAt: Date;
    staff: { emailAddress: string | null; phoneNumber: string | null };
  }[];
};

/** 單人頁資料：名單那一列、表單答案、電話紀錄（新到舊，含撰寫者）。找不到回 null。 */
export async function getParticipantDetail(id: number): Promise<ParticipantDetail | null> {
  const p = await db.participant.findUnique({
    where: { id },
    include: {
      contactLogs: {
        orderBy: [{ contactedAt: "desc" }, { id: "desc" }],
        include: { staffUser: { select: { emailAddress: true, phoneNumber: true } } },
      },
    },
  });
  if (!p) return null;

  const now = new Date();
  const activity = await loadActivity(windowsOf([p]), waitlistUserIds([p]), now);
  const raw = p.formData;
  const formData = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

  return {
    row: toRow(p, activity, now),
    formData,
    contactLogs: p.contactLogs.map((log) => ({
      id: log.id,
      contactedAt: log.contactedAt,
      outcome: log.outcome,
      content: log.content,
      nextContactAt: log.nextContactAt,
      createdAt: log.createdAt,
      staff: { emailAddress: log.staffUser.emailAddress, phoneNumber: log.staffUser.phoneNumber },
    })),
  };
}
