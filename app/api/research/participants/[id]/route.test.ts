import { beforeEach, describe, expect, it, vi } from "vitest";

type P = {
  id: number;
  studyId: string;
  userId: number | null;
  boundAt: Date | null;
  status: string;
  withdrawnAt: Date | null;
  contactPhone: string | null;
  note: string | null;
  systemNote: string | null;
  posttestOpenedAt: Date | null;
  posttestDoneAt: Date | null;
  studyGroup: string | null;
  usageStartOn: Date | null;
  formSubmittedAt: Date | null;
  importedAt: Date;
};
type Log = { id: number; participantId: number; staffUserId: number; outcome: string; nextContactAt: Date | null };
type Binding = { participantId: number; userId: number; boundAt: Date; unboundAt: Date | null };

const store = vi.hoisted(() => ({
  p: null as unknown,
  logs: [] as unknown[],
  bindings: [] as unknown[],
  /** 測試用：下一次寫入前讓「另一位助理」先改掉資料 */
  raceBeforeWrite: null as null | (() => void),
}));

/** updateMany 的條件：每個欄位都要等於目前的值才寫入（模擬資料庫的條件式更新） */
const matches = (row: Record<string, unknown>, where: Record<string, unknown>) =>
  Object.entries(where).every(([k, v]) => {
    if (v && typeof v === "object" && !(v instanceof Date)) return true; // 巢狀條件這裡不用
    return row[k] === v;
  });

vi.mock("@/lib/require-research-staff", () => ({
  requireResearchStaff: async () => ({ ok: true, user: { id: 42 } }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const { db } = await import("@/lib/db");
      return fn(db);
    },
    participant: {
      findUnique: async ({ where }: { where: { id: number } }) =>
        (store.p as P | null)?.id === where.id ? { ...(store.p as P) } : null,
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Partial<P> }) => {
        if (store.raceBeforeWrite) {
          const race = store.raceBeforeWrite;
          store.raceBeforeWrite = null;
          race();
        }
        const row = store.p as P | null;
        if (!row || !matches(row as unknown as Record<string, unknown>, where)) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    },
    participantBinding: {
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Partial<Binding> }) => {
        const hit = (store.bindings as Binding[]).filter((b) => matches(b as unknown as Record<string, unknown>, where));
        for (const b of hit) Object.assign(b, data);
        return { count: hit.length };
      },
    },
    contactLog: {
      create: async ({ data }: { data: Omit<Log, "id"> }) => {
        const log = { id: store.logs.length + 1, ...data };
        store.logs.push(log);
        return log;
      },
    },
  },
}));

const { PATCH } = await import("./route");
const { POST } = await import("./contacts/route");

const p = () => store.p as P;
const ctx = (id = "1") => ({ params: Promise.resolve({ id }) });
const req = (body: unknown) =>
  new Request("http://localhost/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => {
  store.p = {
    id: 1, studyId: "F01", userId: 7, boundAt: new Date("2026-12-01T02:00:00Z"), status: "enrolled", withdrawnAt: null,
    contactPhone: "0912345678", note: null, systemNote: null, posttestOpenedAt: null, posttestDoneAt: null,
    studyGroup: null, usageStartOn: null,
    formSubmittedAt: new Date("2026-12-05T02:00:00Z"), importedAt: new Date("2026-12-05T03:00:00Z"),
  } satisfies P;
  store.logs = [];
  store.bindings = [{ participantId: 1, userId: 7, boundAt: new Date("2026-12-01T02:00:00Z"), unboundAt: null }] satisfies Binding[];
  store.raceBeforeWrite = null;
});

describe("PATCH /api/research/participants/[id]", () => {
  it("開啟後測記下時間，取消清除", async () => {
    expect((await PATCH(req({ posttestOpened: true }), ctx())).status).toBe(200);
    expect(p().posttestOpenedAt).toBeInstanceOf(Date);
    await PATCH(req({ posttestOpened: false }), ctx());
    expect(p().posttestOpenedAt).toBeNull();
  });

  it("勾後測完成與取消", async () => {
    await PATCH(req({ posttestDone: true }), ctx());
    expect(p().posttestDoneAt).toBeInstanceOf(Date);
    await PATCH(req({ posttestDone: false }), ctx());
    expect(p().posttestDoneAt).toBeNull();
  });

  it("解除綁定清掉帳號與綁定時間，綁定紀錄記下解除時間（之後同一個帳號重綁同一編號，舊活動才找得回來）", async () => {
    await PATCH(req({ unbind: true }), ctx());
    expect(p().userId).toBeNull();
    expect(p().boundAt).toBeNull();
    const [b] = store.bindings as Binding[];
    expect(b.unboundAt).toBeInstanceOf(Date);
  });

  it("改成已退出時記下退出時間，再按一次儲存不改時間，改回收案中清掉（研究匯出只算退出前的活動）", async () => {
    await PATCH(req({ status: "withdrawn" }), ctx());
    const first = p().withdrawnAt;
    expect(first).toBeInstanceOf(Date);
    (store.p as P).withdrawnAt = new Date("2026-12-10T02:00:00Z");
    await PATCH(req({ status: "withdrawn", note: "家人住院" }), ctx());
    expect(p().withdrawnAt?.toISOString()).toBe("2026-12-10T02:00:00.000Z");
    await PATCH(req({ status: "enrolled" }), ctx());
    expect(p().withdrawnAt).toBeNull();
  });

  it("兩位助理同時改備註：後存的那位看到的是舊備註，回 409、不覆寫先存的", async () => {
    (store.p as P).note = "週三下午比較方便";
    store.raceBeforeWrite = () => {
      (store.p as P).note = "週三下午比較方便\n已改週四";
    };
    const res = await PATCH(req({ note: "改打手機", noteBase: "週三下午比較方便", status: "enrolled" }), ctx());
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({ error: "changed" });
    expect(p().note).toBe("週三下午比較方便\n已改週四");
  });

  it("存備註不會動到系統標記；系統標記只能整段清除，清除時標記已被更新就回 409", async () => {
    (store.p as P).systemNote = "【編號重複】2026-12-20 10:00（台北時間）新送來：林小華，電話末 3 碼 111。未匯入，請聯絡研究者。";
    await PATCH(req({ note: "已聯絡研究者", noteBase: null }), ctx());
    expect(p().note).toBe("已聯絡研究者");
    expect(p().systemNote).toContain("【編號重複】");

    const stale = await PATCH(req({ clearSystemNote: true, systemNoteBase: "別的內容" }), ctx());
    expect(stale.status).toBe(409);
    expect(p().systemNote).toContain("【編號重複】");

    const ok = await PATCH(req({ clearSystemNote: true, systemNoteBase: p().systemNote }), ctx());
    expect(ok.status).toBe(200);
    expect(p().systemNote).toBeNull();
    expect(p().note).toBe("已聯絡研究者");
  });

  it("noteBase、systemNoteBase 型別不對、clearSystemNote 不是布林回 400", async () => {
    expect((await PATCH(req({ note: "x", noteBase: 3 }), ctx())).status).toBe(400);
    expect((await PATCH(req({ clearSystemNote: "yes" }), ctx())).status).toBe(400);
  });

  it("狀態只接受收案中／已完成／已退出", async () => {
    expect((await PATCH(req({ status: "withdrawn" }), ctx())).status).toBe(200);
    expect(p().status).toBe("withdrawn");
    expect((await PATCH(req({ status: "deleted" }), ctx())).status).toBe(400);
    expect(p().status).toBe("withdrawn");
  });

  it("改電話與備註，空字串存成 null", async () => {
    await PATCH(req({ contactPhone: " 0987654321 ", note: "" }), ctx());
    expect(p().contactPhone).toBe("0987654321");
    expect(p().note).toBeNull();
  });

  it("找不到受測者回 404、沒有可改的欄位回 400、布林欄位型別錯回 400", async () => {
    expect((await PATCH(req({ note: "x" }), ctx("9"))).status).toBe(404);
    expect((await PATCH(req({}), ctx())).status).toBe(400);
    expect((await PATCH(req({ unbind: "yes" }), ctx())).status).toBe(400);
  });

  describe("組別與使用開始日", () => {
    const startOn = () => p().usageStartOn?.toISOString().slice(0, 10) ?? null;

    it("選等待組沒帶開始日：自動填收案日（前測表單送出的台北日期）加一個月", async () => {
      expect((await PATCH(req({ studyGroup: "waitlist" }), ctx())).status).toBe(200);
      expect(p().studyGroup).toBe("waitlist");
      expect(startOn()).toBe("2027-01-05");
    });

    it("沒有表單送出時間就用匯入日；月底超出取該月最後一天（1/31 → 2/28）", async () => {
      (store.p as P).formSubmittedAt = null;
      (store.p as P).importedAt = new Date("2027-01-31T03:00:00Z");
      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      expect(startOn()).toBe("2027-02-28");
    });

    it("匯入日用台北日期：UTC 12-31 17:00 是台北 1/1，加一個月是 2/1", async () => {
      (store.p as P).formSubmittedAt = new Date("2026-12-31T17:00:00Z");
      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      expect(startOn()).toBe("2027-02-01");
    });

    it("助理手動指定開始日就用助理的；之後只改開始日也可以", async () => {
      await PATCH(req({ studyGroup: "waitlist", usageStartOn: "2027-01-20" }), ctx());
      expect(startOn()).toBe("2027-01-20");
      expect((await PATCH(req({ usageStartOn: "2027-01-25" }), ctx())).status).toBe(200);
      expect(startOn()).toBe("2027-01-25");
      expect(p().studyGroup).toBe("waitlist");
    });

    it("已是等待組再按儲存、沒帶開始日：沿用原本的，不重算", async () => {
      await PATCH(req({ studyGroup: "waitlist", usageStartOn: "2027-01-20" }), ctx());
      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      expect(startOn()).toBe("2027-01-20");
    });

    it("改回介入組或未設定：開始日清掉", async () => {
      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      expect(startOn()).not.toBeNull();
      await PATCH(req({ studyGroup: "intervention" }), ctx());
      expect(p().studyGroup).toBe("intervention");
      expect(p().usageStartOn).toBeNull();

      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      await PATCH(req({ studyGroup: "" }), ctx());
      expect(p().studyGroup).toBeNull();
      expect(p().usageStartOn).toBeNull();

      await PATCH(req({ studyGroup: "waitlist" }), ctx());
      await PATCH(req({ studyGroup: null }), ctx());
      expect(p().studyGroup).toBeNull();
      expect(p().usageStartOn).toBeNull();
    });

    it("組別不在選項內、開始日不是真實日期回 400，資料不變", async () => {
      expect((await PATCH(req({ studyGroup: "control" }), ctx())).status).toBe(400);
      expect((await PATCH(req({ studyGroup: "waitlist", usageStartOn: "2026-02-31" }), ctx())).status).toBe(400);
      expect((await PATCH(req({ studyGroup: "waitlist", usageStartOn: "明天" }), ctx())).status).toBe(400);
      expect((await PATCH(req({ studyGroup: 1 }), ctx())).status).toBe(400);
      expect(p().studyGroup).toBeNull();
      expect(p().usageStartOn).toBeNull();
    });

    it("非等待組不能設開始日（未設定、介入組單獨送開始日都回 400）", async () => {
      expect((await PATCH(req({ usageStartOn: "2027-01-20" }), ctx())).status).toBe(400);
      expect((await PATCH(req({ studyGroup: "intervention", usageStartOn: "2027-01-20" }), ctx())).status).toBe(400);
      expect(p().usageStartOn).toBeNull();
    });
  });
});

describe("POST /api/research/participants/[id]/contacts", () => {
  it("新增電話紀錄並記下撰寫者，下次聯絡日以台北日期解讀", async () => {
    const res = await POST(
      req({ contactedAt: "2026-12-10T14:00", outcome: "no_answer", content: "沒接", nextContactAt: "2026-12-12" }),
      ctx(),
    );
    expect(res.status).toBe(201);
    const log = store.logs[0] as Log & { contactedAt: Date };
    expect(log.staffUserId).toBe(42);
    expect(log.participantId).toBe(1);
    expect(log.outcome).toBe("no_answer");
    expect(log.nextContactAt?.toISOString()).toBe("2026-12-11T16:00:00.000Z");
    expect(log.contactedAt.toISOString()).toBe("2026-12-10T06:00:00.000Z");
  });

  it("結果不在選項內或聯絡時間無效回 400", async () => {
    expect((await POST(req({ contactedAt: "2026-12-10", outcome: "busy" }), ctx())).status).toBe(400);
    expect((await POST(req({ contactedAt: "昨天", outcome: "answered" }), ctx())).status).toBe(400);
    expect(store.logs).toHaveLength(0);
  });

  it("受測者不存在回 404", async () => {
    expect((await POST(req({ contactedAt: "2026-12-10", outcome: "answered" }), ctx("9"))).status).toBe(404);
  });
});
