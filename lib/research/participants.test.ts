import { describe, expect, it, vi } from "vitest";

const dbMock = vi.hoisted(() => ({
  participant: { findMany: vi.fn() },
  pageView: { groupBy: vi.fn(async () => []) },
  loginEvent: { groupBy: vi.fn(async () => []) },
  learningEvent: { groupBy: vi.fn(async () => []) },
  learningProgress: { groupBy: vi.fn(async () => []) },
  $queryRaw: vi.fn<(strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>>(async () => []),
}));
vi.mock("@/lib/db", () => ({ db: dbMock }));

const { buildFollowUps, activeDaysWindow, countActiveDays, getParticipantRows, isLowUsage } = await import("./participants");
const { taipeiDateKey } = await import("./time");
type Row = Parameters<typeof buildFollowUps>[0][number];

/** 台北時間的某天某時 → Date */
const tp = (s: string) => new Date(`${s}+08:00`);

function row(studyId: string, over: Partial<Row> = {}): Row {
  const base: Row = {
    id: 1,
    studyId,
    fullName: null,
    contactPhone: null,
    bound: true,
    boundAt: tp("2026-12-01T10:00:00"),
    status: "enrolled",
    withdrawnAt: null,
    completedLessons: 0,
    resourcePagesViewed: 0,
    lastActivityAt: null,
    activeDaysLast7: 3,
    studyGroup: null,
    usageStartOn: null,
    usageStartKey: null,
    usageWaiting: false,
    usageJudged: true,
    earlyUseDays: 0,
    lastContactAt: null,
    nextContactAt: null,
    posttestOpenedAt: null,
    posttestDoneAt: null,
    note: null,
    systemNote: null,
    formSubmittedAt: null,
    importedAt: tp("2026-11-30T10:00:00"),
    ...over,
  };
  // 使用開始日沒指定時跟著綁定日走（未綁定為 null），和真正的名單一致
  if (over.usageStartKey === undefined) {
    base.usageStartKey = base.bound && base.boundAt ? taipeiDateKey(base.boundAt) : null;
  }
  return base;
}

const ids = (rows: Row[]) => rows.map((r) => r.studyId);

describe("buildFollowUps（今天要做）", () => {
  it("規格範例：2026-12-10 的 7 天未上線名單", () => {
    const now = tp("2026-12-10T12:00:00");
    const rows = [
      row("F01", { lastActivityAt: tp("2026-12-09T12:00:00") }),
      row("F02", { lastActivityAt: tp("2026-12-02T12:00:00") }),
      row("F03"),
      row("F04", { boundAt: tp("2026-12-08T10:00:00") }),
      row("F05", { bound: false, boundAt: null }),
    ];
    const f = buildFollowUps(rows, now);
    expect(ids(f.inactive)).toEqual(["F02", "F03"]);
    expect(ids(f.notBound)).toEqual(["F05"]);
  });

  it("已完成或已退出的受測者不列入 7 天未上線", () => {
    const now = tp("2026-12-10T12:00:00");
    const f = buildFollowUps(
      [row("F06", { status: "completed" }), row("F07", { status: "withdrawn" })],
      now,
    );
    expect(f.inactive).toEqual([]);
  });

  it("下次聯絡日是昨天或今天就列入該打電話，明天不列", () => {
    const now = tp("2026-12-10T09:00:00");
    const f = buildFollowUps(
      [
        row("F01", { nextContactAt: tp("2026-12-09T00:00:00") }),
        row("F02", { nextContactAt: tp("2026-12-10T00:00:00") }),
        row("F03", { nextContactAt: tp("2026-12-11T00:00:00") }),
      ],
      now,
    );
    expect(ids(f.callsDue)).toEqual(["F01", "F02"]);
  });

  it("較新的電話紀錄沒有下次聯絡日（row.nextContactAt 為 null）就不列入", () => {
    const f = buildFollowUps([row("F02", { nextContactAt: null })], tp("2026-12-10T09:00:00"));
    expect(f.callsDue).toEqual([]);
  });

  it("「今天」用台北日期：UTC 前一天 16:30 已是台北的今天", () => {
    // UTC 2026-12-09T16:30Z = 台北 2026-12-10 00:30
    const now = new Date("2026-12-09T16:30:00Z");
    const f = buildFollowUps([row("F01", { nextContactAt: tp("2026-12-10T00:00:00") })], now);
    expect(ids(f.callsDue)).toEqual(["F01"]);
  });

  it("近 7 天用不到 2 天：只列已綁定、收案中、天數少於 2 的人", () => {
    const f = buildFollowUps(
      [
        row("F01", { activeDaysLast7: 0 }),
        row("F02", { activeDaysLast7: 1 }),
        row("F03", { activeDaysLast7: 2 }),
        row("F04", { activeDaysLast7: 1, status: "completed" }),
        row("F05", { activeDaysLast7: 0, status: "withdrawn" }),
        row("F06", { activeDaysLast7: null, bound: false, boundAt: null }),
      ],
      tp("2026-12-10T12:00:00"),
    );
    expect(ids(f.lowUsage)).toEqual(["F01", "F02"]);
    expect(isLowUsage(row("F07", { activeDaysLast7: 1 }))).toBe(true);
    expect(isLowUsage(row("F08", { activeDaysLast7: 2 }))).toBe(false);
  });

  it("新的篩選沒有取代舊的：昨天才用過但近 7 天只用 1 天，在「用不到 2 天」但不在「超過 7 天沒上線」", () => {
    const now = tp("2026-12-10T12:00:00");
    const f = buildFollowUps([row("F01", { activeDaysLast7: 1, lastActivityAt: tp("2026-12-09T12:00:00") })], now);
    expect(ids(f.lowUsage)).toEqual(["F01"]);
    expect(f.inactive).toEqual([]);
  });
});

describe("近 7 天使用天數", () => {
  it("視窗含今天共 7 個台北日期：2026-12-10 → 12-04 到 12-10，起點是台北 12-04 00:00", () => {
    const w = activeDaysWindow(tp("2026-12-10T12:00:00"));
    expect(w.startKey).toBe("2026-12-04");
    expect(w.endKey).toBe("2026-12-10");
    expect(w.since.toISOString()).toBe("2026-12-03T16:00:00.000Z");
  });

  it("跨月也對：2026-12-03 → 11-27 到 12-03", () => {
    expect(activeDaysWindow(tp("2026-12-03T08:00:00")).startKey).toBe("2026-11-27");
  });

  it("跨台北午夜邊界：UTC 12-09 16:30 已是台北 12-10，視窗跟著往後一天", () => {
    const now = new Date("2026-12-09T16:30:00Z");
    const w = activeDaysWindow(now);
    expect(w.endKey).toBe("2026-12-10");
    expect(w.startKey).toBe("2026-12-04");
    const counts = countActiveDays(
      [
        { userId: 1, day: "2026-12-03" }, // 視窗外（前一天）
        { userId: 1, day: "2026-12-04" },
        { userId: 1, day: "2026-12-10" },
      ],
      now,
    );
    expect(counts.get(1)).toBe(2);
  });

  it("同一天重複列只算一天；視窗外的日期不算；沒有活動的人不在結果裡", () => {
    const now = tp("2026-12-10T12:00:00");
    const counts = countActiveDays(
      [
        { userId: 1, day: "2026-12-09" },
        { userId: 1, day: "2026-12-09" },
        { userId: 1, day: "2026-12-03" },
        { userId: 1, day: "2026-12-11" },
        { userId: 2, day: "2026-12-01" },
      ],
      now,
    );
    expect(counts.get(1)).toBe(1);
    expect(counts.has(2)).toBe(false);
  });

  it("getParticipantRows：一次聚合查詢取得天數，已綁定顯示天數（沒活動為 0），未綁定為 null；不隨人數增加查詢次數", async () => {
    const base = {
      fullName: null, contactPhone: null, status: "enrolled", note: null, formSubmittedAt: null,
      posttestOpenedAt: null, posttestDoneAt: null, contactLogs: [], importedAt: tp("2026-11-30T10:00:00"),
    };
    dbMock.participant.findMany.mockResolvedValue([
      { ...base, id: 1, studyId: "A01", userId: 11, boundAt: tp("2026-12-01T10:00:00") },
      { ...base, id: 2, studyId: "A02", userId: 12, boundAt: tp("2026-12-01T10:00:00") },
      { ...base, id: 3, studyId: "A03", userId: null, boundAt: null },
    ]);
    dbMock.$queryRaw.mockClear();
    dbMock.$queryRaw.mockResolvedValue([
      { user_id: 11, day: "2026-12-09" },
      { user_id: 11, day: "2026-12-10" },
      { user_id: 11, day: "2026-12-10" },
    ]);
    const rows = await getParticipantRows(tp("2026-12-10T12:00:00"));
    expect(rows.map((r) => [r.studyId, r.activeDaysLast7])).toEqual([["A01", 2], ["A02", 0], ["A03", null]]);
    expect(dbMock.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it("名單摘要（已讀、資源瀏覽、最後上線）只算綁定之後；已退出的人只算退出之前，和研究匯出同一個規則", async () => {
    const base = {
      fullName: null, contactPhone: null, note: null, systemNote: null, formSubmittedAt: null,
      posttestOpenedAt: null, posttestDoneAt: null, contactLogs: [], importedAt: tp("2026-11-30T10:00:00"),
      studyGroup: null, usageStartOn: null,
    };
    const bound = tp("2026-12-01T10:00:00");
    const left = tp("2026-12-08T09:00:00");
    dbMock.participant.findMany.mockResolvedValue([
      { ...base, id: 1, studyId: "A01", userId: 11, boundAt: bound, status: "enrolled", withdrawnAt: null },
      { ...base, id: 2, studyId: "A02", userId: 12, boundAt: bound, status: "withdrawn", withdrawnAt: left },
      { ...base, id: 3, studyId: "A03", userId: 13, boundAt: null, status: "enrolled", withdrawnAt: null },
    ]);
    dbMock.pageView.groupBy.mockClear();
    dbMock.learningProgress.groupBy.mockClear();
    dbMock.$queryRaw.mockReset();
    dbMock.$queryRaw.mockResolvedValue([]);
    await getParticipantRows(tp("2026-12-10T12:00:00"));

    const windows = [
      { userId: 11, createdAt: { gte: bound } },
      { userId: 12, createdAt: { gte: bound, lt: left } },
      { userId: 13 },
    ];
    expect(dbMock.pageView.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { OR: windows } }));
    expect(dbMock.loginEvent.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { OR: windows } }));
    expect(dbMock.learningEvent.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { OR: windows } }));
    expect(dbMock.learningProgress.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "completed",
          OR: [
            { userId: 11, completedAt: { gte: bound } },
            { userId: 12, completedAt: { gte: bound, lt: left } },
            { userId: 13 },
          ],
        },
      }),
    );
    // 近 7 天使用天數的 SQL 也排除綁定前與退出後的活動
    const sql = (dbMock.$queryRaw.mock.calls[0][0] as TemplateStringsArray).join("?");
    expect(sql).toContain("e.created_at >= p.bound_at");
    expect(sql).toContain("e.created_at < p.withdrawn_at");
  });

  it("沒有已綁定的人時不查資料庫", async () => {
    dbMock.participant.findMany.mockResolvedValue([]);
    dbMock.$queryRaw.mockClear();
    expect(await getParticipantRows(tp("2026-12-10T12:00:00"))).toEqual([]);
    expect(dbMock.$queryRaw).not.toHaveBeenCalled();
  });
});

describe("使用開始日、7 天緩衝與等待組", () => {
  const base = {
    fullName: null, contactPhone: null, status: "enrolled", note: null, formSubmittedAt: null,
    posttestOpenedAt: null, posttestDoneAt: null, contactLogs: [], importedAt: tp("2026-11-30T10:00:00"),
    studyGroup: null, usageStartOn: null,
  };
  /** 資料庫 DATE 欄位讀出來是 UTC 午夜 */
  const dateCol = (key: string) => new Date(`${key}T00:00:00Z`);

  /** 用假資料庫算名單：activeDays 是 user_id → 有活動日期；early 是 user_id → 提前使用天數 */
  async function compute(
    participants: Record<string, unknown>[],
    now: Date,
    opts: { days?: { user_id: number; day: string }[]; early?: { user_id: number; days: number }[]; lastLogin?: Date } = {},
  ) {
    dbMock.participant.findMany.mockResolvedValue(participants);
    dbMock.loginEvent.groupBy.mockResolvedValue(
      (opts.lastLogin ? [{ userId: 21, _max: { createdAt: opts.lastLogin } }] : []) as never,
    );
    dbMock.$queryRaw.mockReset();
    dbMock.$queryRaw.mockImplementation(async (strings) =>
      strings.join("").includes("COUNT(DISTINCT") ? (opts.early ?? []) : (opts.days ?? []),
    );
    const rows = await getParticipantRows(now);
    return { rows, followUps: buildFollowUps(rows, now) };
  }

  const intervention = { ...base, id: 1, studyId: "A01", userId: 21, studyGroup: "intervention", boundAt: tp("2026-12-04T10:00:00") };

  it("7 天緩衝：使用第 6 天只顯示天數、不標、不列入；第 7 天起才判斷", async () => {
    const days = [{ user_id: 21, day: "2026-12-04" }];
    // 綁定日 12-04 是第 1 天，12-09 是第 6 天
    const day6 = await compute([intervention], tp("2026-12-09T12:00:00"), { days });
    expect(day6.rows[0]).toMatchObject({ activeDaysLast7: 1, usageJudged: false, usageStartKey: "2026-12-04" });
    expect(isLowUsage(day6.rows[0])).toBe(false);
    expect(ids(day6.followUps.lowUsage)).toEqual([]);

    const day7 = await compute([intervention], tp("2026-12-10T12:00:00"), { days });
    expect(day7.rows[0]).toMatchObject({ activeDaysLast7: 1, usageJudged: true });
    expect(ids(day7.followUps.lowUsage)).toEqual(["A01"]);
  });

  it("7 天緩衝的日界線用台北日期：台北 12-09 23:59:59 還是第 6 天，12-10 00:00:00 變第 7 天", async () => {
    const beforeMidnight = await compute([intervention], new Date("2026-12-09T15:59:59Z"));
    expect(beforeMidnight.rows[0].usageJudged).toBe(false);
    const afterMidnight = await compute([intervention], new Date("2026-12-09T16:00:00Z"));
    expect(afterMidnight.rows[0].usageJudged).toBe(true);
  });

  it("綁定當天晚上（台北 23:30）也算第 1 天；未設組別與介入組一樣從綁定日起算", async () => {
    const late = { ...intervention, studyGroup: null, boundAt: tp("2026-12-04T23:30:00") };
    const { rows } = await compute([late], tp("2026-12-10T12:00:00"));
    expect(rows[0]).toMatchObject({ studyGroup: null, usageStartKey: "2026-12-04", usageJudged: true });
    const day6 = await compute([late], tp("2026-12-09T23:59:59"));
    expect(day6.rows[0].usageJudged).toBe(false);
  });

  const waitlist = {
    ...base, id: 2, studyId: "W01", userId: 22, studyGroup: "waitlist", usageStartOn: dateCol("2027-01-05"),
    boundAt: tp("2026-12-05T10:00:00"),
  };

  it("等待組在開始日之前：等待中、天數為 null，不進使用不足、不進超過 7 天沒上線", async () => {
    // 綁定後 20 天，最後上線是綁定當天，一般情況早就「超過 7 天沒上線」
    const { rows, followUps } = await compute(
      [{ ...waitlist, userId: 21 }],
      tp("2026-12-25T12:00:00"),
      { lastLogin: tp("2026-12-05T10:05:00") },
    );
    expect(rows[0]).toMatchObject({
      studyGroup: "waitlist", usageStartOn: "2027-01-05", usageStartKey: "2027-01-05",
      usageWaiting: true, usageJudged: false, activeDaysLast7: null,
    });
    expect(ids(followUps.lowUsage)).toEqual([]);
    expect(ids(followUps.inactive)).toEqual([]);
  });

  it("等待組開始日當天是第 1 天（不再是等待中、還不判斷），第 7 天起才判斷", async () => {
    const day1 = await compute([waitlist], tp("2027-01-05T00:00:00"));
    expect(day1.rows[0]).toMatchObject({ usageWaiting: false, usageJudged: false, activeDaysLast7: 0 });
    const eveBefore = await compute([waitlist], tp("2027-01-04T23:59:59"));
    expect(eveBefore.rows[0].usageWaiting).toBe(true);
    const day6 = await compute([waitlist], tp("2027-01-10T23:59:59"));
    expect(day6.rows[0].usageJudged).toBe(false);
    const day7 = await compute([waitlist], tp("2027-01-11T00:00:00"));
    expect(day7.rows[0].usageJudged).toBe(true);
    expect(ids(day7.followUps.lowUsage)).toEqual(["W01"]);
  });

  it("等待組開始日之後，「超過 7 天沒上線」從開始日起算，不看等待期前的舊活動", async () => {
    const lastLogin = tp("2026-12-05T10:05:00");
    const day5 = await compute([{ ...waitlist, userId: 21 }], tp("2027-01-09T12:00:00"), { lastLogin });
    expect(ids(day5.followUps.inactive)).toEqual([]);
    const day9 = await compute([{ ...waitlist, userId: 21 }], tp("2027-01-13T12:00:00"), { lastLogin });
    expect(ids(day9.followUps.inactive)).toEqual(["W01"]);
  });

  it("等待組的開始日比綁定日早，從綁定日起算；非等待組即使資料殘留開始日也忽略", async () => {
    const early = { ...waitlist, usageStartOn: dateCol("2026-12-01") };
    const { rows } = await compute([early], tp("2026-12-06T12:00:00"));
    expect(rows[0]).toMatchObject({ usageStartKey: "2026-12-05", usageWaiting: false });
    const stale = { ...intervention, usageStartOn: dateCol("2027-02-01") };
    const result = await compute([stale], tp("2026-12-10T12:00:00"));
    expect(result.rows[0]).toMatchObject({ usageStartOn: null, usageStartKey: "2026-12-04", usageWaiting: false });
  });

  it("等待期提前使用：提前使用的日期數來自一次查詢，沒有的人是 0；非等待組不查", async () => {
    const rows2 = [waitlist, { ...waitlist, id: 3, studyId: "W02", userId: 23 }, intervention];
    const { rows } = await compute(rows2, tp("2026-12-25T12:00:00"), { early: [{ user_id: 22, days: 2 }] });
    expect(rows.map((r) => [r.studyId, r.earlyUseDays])).toEqual([["A01", 0], ["W01", 2], ["W02", 0]]);
    const earlyCalls = dbMock.$queryRaw.mock.calls.filter(([s]) => s.join("").includes("COUNT(DISTINCT"));
    expect(earlyCalls).toHaveLength(1);

    await compute([intervention], tp("2026-12-25T12:00:00"));
    expect(dbMock.$queryRaw.mock.calls.filter(([s]) => s.join("").includes("COUNT(DISTINCT")).length).toBe(0);
  });

  it("天數查詢只在一支 SQL 裡處理等待組的開始日，不會每人查一次", async () => {
    await compute([waitlist, { ...waitlist, id: 3, studyId: "W02", userId: 23 }, intervention], tp("2027-01-12T12:00:00"));
    // 一支近 7 天天數、一支提前使用，與人數無關
    expect(dbMock.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
