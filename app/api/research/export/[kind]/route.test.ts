import { describe, expect, it, vi } from "vitest";

// F01 已綁定（userId 7，綁定於 12/01 10:00 台北）；F05 未綁定；使用者 99 不是受測者
// F06 已退出（userId 8，12/08 10:00 台北退出）；F07 撤回研究同意（userId 9，帳號的 researchConsentGranted 為 false）
// F08 撤回同意後被助理解除綁定：userId 已清空，只剩綁定紀錄記得曾綁過帳號 10（同意為 false）
vi.mock("@/lib/require-admin", () => ({
  requireAdmin: async () => ({ ok: true, user: { id: 42, isAdmin: true } }),
}));

const BOUND_AT = new Date("2026-12-01T02:00:00Z");
const T = new Date("2026-12-01T02:00:00Z");
const BEFORE = new Date("2026-11-20T02:00:00Z");
const LEFT = new Date("2026-12-08T02:00:00Z");
const AFTER_LEFT = new Date("2026-12-09T02:00:00Z");

type Where = { OR: { userId: number; createdAt?: { gte?: Date; lt?: Date } }[] };
const matches = (where: Where, row: { userId: number; createdAt: Date }) =>
  where.OR.some(
    (c) =>
      c.userId === row.userId &&
      (!c.createdAt?.gte || row.createdAt >= c.createdAt.gte) &&
      (!c.createdAt?.lt || row.createdAt < c.createdAt.lt),
  );

const lesson = { title: "第一篇", module: { title: "主題一" } };
const events = [
  { id: 1, userId: 7, kind: "play", playbackPosition: 0, createdAt: T, lesson },
  { id: 2, userId: 7, kind: "pause", playbackPosition: 30, createdAt: T, lesson },
  { id: 3, userId: 7, kind: "complete", playbackPosition: 60, createdAt: T, lesson },
  // 這次綁定之前（例如先前綁別的編號時）的紀錄，不能算到 F01
  { id: 4, userId: 7, kind: "play", playbackPosition: 0, createdAt: BEFORE, lesson },
  // F06 退出前一筆、退出後一筆
  { id: 5, userId: 8, kind: "play", playbackPosition: 0, createdAt: T, lesson },
  { id: 6, userId: 8, kind: "play", playbackPosition: 0, createdAt: AFTER_LEFT, lesson },
  // F07 撤回同意：一筆都不能出現
  { id: 7, userId: 9, kind: "play", playbackPosition: 0, createdAt: T, lesson },
];
const views = [
  { userId: 7, path: "/resources", createdAt: T },
  { userId: 99, path: "/resources", createdAt: T },
  { userId: 9, path: "/resources/goal/foreign", createdAt: T },
];
/** 撤回同意查詢用的假資料：每筆受測者目前綁的帳號、曾綁過的帳號；帳號 → 研究同意 */
const CONSENT: Record<number, boolean> = { 7: true, 8: true, 9: false, 10: false };
const ALL = [
  { studyId: "F01", userId: 7, bindings: [7] },
  { studyId: "F05", userId: null, bindings: [] as number[] },
  { studyId: "F06", userId: 8, bindings: [8] },
  { studyId: "F07", userId: 9, bindings: [9] },
  { studyId: "F08", userId: null, bindings: [10] },
];
const WITHDRAWN = { is: { profile: { is: { researchConsentGranted: false } } } };
/** 照 Prisma 的意思解讀撤回同意查詢條件：目前的帳號（user）或曾綁過的帳號（bindings.some.user）同意為 false */
function consentWhereHits(where: Record<string, unknown>, p: (typeof ALL)[number]): boolean {
  if (Array.isArray(where.OR)) return where.OR.some((w) => consentWhereHits(w as Record<string, unknown>, p));
  if (where.user) {
    expect(where.user).toEqual(WITHDRAWN);
    return p.userId !== null && CONSENT[p.userId] === false;
  }
  if (where.bindings) {
    expect(where.bindings).toEqual({ some: { user: WITHDRAWN } });
    return p.bindings.some((u) => CONSENT[u] === false);
  }
  throw new Error("unexpected consent where: " + JSON.stringify(where));
}
const BOUND = [
  { studyId: "F01", userId: 7, boundAt: BOUND_AT, status: "enrolled", withdrawnAt: null },
  { studyId: "F06", userId: 8, boundAt: BOUND_AT, status: "withdrawn", withdrawnAt: LEFT },
  { studyId: "F07", userId: 9, boundAt: BOUND_AT, status: "enrolled", withdrawnAt: null },
];

vi.mock("@/lib/db", () => ({
  db: {
    participant: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) => {
        // 已綁定受測者的查詢帶 userId 條件；其他都是撤回同意的查詢
        if (where?.userId) return BOUND;
        if (!where) return [];
        return ALL.filter((p) => consentWhereHits(where, p)).map((p) => ({ studyId: p.studyId }));
      },
    },
    learningEvent: { findMany: async ({ where }: { where: Where }) => events.filter((e) => matches(where, e)) },
    pageView: { findMany: async ({ where }: { where: Where }) => views.filter((v) => matches(where, v)) },
    quizResponse: { findMany: async () => [] },
    loginEvent: {
      findMany: async ({ where }: { where: Where }) =>
        [{ userId: 10, method: "line", createdAt: T }].filter((l) => matches(where, l)),
    },
    contactLog: {
      findMany: async () => [
        {
          contactedAt: T, outcome: "answered", content: "=HYPERLINK(\"x\")", nextContactAt: null, createdAt: T,
          participant: { studyId: "F05" }, staffUser: { emailAddress: "staff@example.com", phoneNumber: null },
        },
        {
          contactedAt: T, outcome: "answered", content: "撤回同意", nextContactAt: null, createdAt: T,
          participant: { studyId: "F07" }, staffUser: { emailAddress: "staff@example.com", phoneNumber: null },
        },
        {
          contactedAt: T, outcome: "answered", content: "撤回後解除綁定", nextContactAt: null, createdAt: T,
          participant: { studyId: "F08" }, staffUser: { emailAddress: "staff@example.com", phoneNumber: null },
        },
      ],
    },
  },
}));

const participantRow = (over: Record<string, unknown>) => ({
  id: 1, studyId: "F01", fullName: "王小明", contactPhone: "0912345678", bound: true, boundAt: BOUND_AT,
  status: "enrolled", completedLessons: 2, resourcePagesViewed: 1, lastActivityAt: null, activeDaysLast7: 1,
  studyGroup: null, usageStartOn: null, usageStartKey: "2026-12-01", usageWaiting: false, usageJudged: false,
  earlyUseDays: 0, lastContactAt: null, nextContactAt: null, posttestOpenedAt: null, posttestDoneAt: null,
  note: null, systemNote: null, withdrawnAt: null, formSubmittedAt: null, importedAt: BEFORE,
  ...over,
});
vi.mock("@/lib/research/participants", () => ({
  getParticipantRows: async () => [
    participantRow({ studyId: "F01", studyGroup: "intervention", usageStartKey: "2026-12-01" }),
    participantRow({ studyId: "F02", fullName: "林等待", studyGroup: "waitlist", usageStartOn: "2027-01-05", usageStartKey: "2027-01-05" }),
    participantRow({ studyId: "F03", fullName: "未設定者", studyGroup: null, usageStartKey: "2026-12-01" }),
    participantRow({ studyId: "F04", fullName: "未綁定者", bound: false, boundAt: null, studyGroup: null, usageStartKey: null }),
    participantRow({ studyId: "F06", fullName: "退出者", status: "withdrawn", withdrawnAt: LEFT, note: "家人住院", systemNote: "【編號重複】標記" }),
    participantRow({ studyId: "F07", fullName: "撤回同意者" }),
    participantRow({ studyId: "F08", fullName: "撤回後解綁者", contactPhone: "0911888888", bound: false, boundAt: null, usageStartKey: null }),
  ],
}));

const { GET } = await import("./route");

const get = (kind: string) => GET(new Request("http://localhost/x"), { params: Promise.resolve({ kind }) });
const lines = async (res: Response) => (await res.text()).replace(/^﻿/, "").split("\r\n");

describe("GET /api/research/export/[kind]", () => {
  it("播放事件：每列用研究編號識別、沒有內部 ID 欄，且只含這次綁定之後的紀錄", async () => {
    const res = await get("learning-events");
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    const [header, ...rows] = await lines(res);
    expect(header).toBe('"研究編號","主題","篇章","事件","播放位置（秒）","時間"');
    const f01 = rows.filter((r) => r.startsWith('"F01",'));
    expect(f01).toHaveLength(3);
    expect(f01.join("\n")).not.toContain("2026-11-20");
    expect(header).not.toMatch(/ID|userId|使用者編號/);
  });

  it("已退出的受測者保留退出前的紀錄，退出之後的不匯出", async () => {
    const [, ...rows] = await lines(await get("learning-events"));
    const f06 = rows.filter((r) => r.startsWith('"F06",'));
    expect(f06).toHaveLength(1);
    expect(f06[0]).toContain("2026-12-01 10:00");
  });

  it("撤回研究同意的受測者不出現在任何一種下載檔案", async () => {
    for (const kind of ["participants", "contacts", "learning-events", "page-views"]) {
      const text = (await lines(await get(kind))).join("\n");
      expect(text, kind).not.toContain("F07");
      expect(text, kind).not.toContain("撤回同意");
    }
  });

  it("瀏覽紀錄只含已綁定受測者，不含非受測者", async () => {
    const [, ...rows] = await lines(await get("page-views"));
    expect(rows).toEqual(['"F01","/resources","2026-12-01 10:00"']);
  });

  it("電話紀錄含未綁定受測者，公式字樣前置單引號", async () => {
    const [, row] = await lines(await get("contacts"));
    expect(row.startsWith('"F05",')).toBe(true);
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it("受測者名單多「組別」「使用開始日」兩欄：介入組、等待組、未設定；開始日是實際用來計算的日期，未綁定留空", async () => {
    const res = await get("participants");
    const [header, ...rows] = await lines(res);
    const cells = (line: string) => line.split(",").map((c) => c.replace(/"/g, ""));
    const cols = cells(header);
    expect(cols.slice(0, 7)).toEqual(["研究編號", "姓名", "聯絡電話", "狀態", "組別", "使用開始日", "是否已綁定"]);
    const byId = Object.fromEntries(rows.map((r) => [cells(r)[0], cells(r)]));
    expect(byId.F01.slice(4, 6)).toEqual(["介入組", "2026-12-01"]);
    expect(byId.F02.slice(4, 6)).toEqual(["等待組", "2027-01-05"]);
    expect(byId.F03.slice(4, 6)).toEqual(["未設定", "2026-12-01"]);
    expect(byId.F04.slice(4, 6)).toEqual(["未設定", ""]);
    // 每列欄位數都和標題一致
    for (const r of rows) expect(cells(r)).toHaveLength(cols.length);
  });

  it("受測者名單最後兩欄是「系統標記」「退出時間」：助理備註和系統標記分開，已退出的人有退出時間", async () => {
    const [header, ...rows] = await lines(await get("participants"));
    const cells = (line: string) => line.split(",").map((c) => c.replace(/"/g, ""));
    const cols = cells(header);
    expect(cols.slice(-2)).toEqual(["系統標記", "退出時間"]);
    const f06 = cells(rows.find((r) => r.startsWith('"F06",'))!);
    expect(f06[cols.indexOf("備註")]).toBe("家人住院");
    expect(f06[cols.indexOf("系統標記")]).toBe("【編號重複】標記");
    expect(f06[cols.indexOf("退出時間")]).toBe("2026-12-08 10:00");
  });

  it("撤回同意後被助理解除綁定的受測者，六種下載檔案都不含他的編號、姓名、電話與聯絡紀錄", async () => {
    for (const kind of ["participants", "contacts", "learning-events", "quiz-responses", "page-views", "logins"]) {
      const res = await get(kind);
      expect(res.status, kind).toBe(200);
      const text = (await lines(res)).join("\n");
      for (const s of ["F08", "撤回後解綁者", "0911888888", "撤回後解除綁定"]) expect(text, `${kind}／${s}`).not.toContain(s);
    }
    // 對照組：沒撤回同意的未綁定受測者照常在名單裡
    expect((await lines(await get("participants"))).join("\n")).toContain("F04");
  });

  it("未知種類回 404", async () => {
    expect((await get("users")).status).toBe(404);
  });
});
