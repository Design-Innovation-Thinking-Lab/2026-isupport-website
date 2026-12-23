import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  id: number;
  studyId: string;
  userId: number | null;
  status: "enrolled" | "completed" | "withdrawn";
  contactPhone: string | null;
  boundAt: Date | null;
};

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  rows: [] as unknown[],
  bindings: [] as unknown[],
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));

// 記憶體裡的收案名單：條件式更新與資料庫一樣，條件不成立就改 0 筆。
const rows = () => mocks.rows as Row[];
const participant = {
  findUnique: vi.fn(async ({ where }: { where: { id?: number; userId?: number; studyId?: string } }) => {
    return (
      rows().find(
        (r) =>
          (where.id !== undefined && r.id === where.id) ||
          (where.userId !== undefined && r.userId === where.userId) ||
          (where.studyId !== undefined && r.studyId === where.studyId)
      ) ?? null
    );
  }),
  updateMany: vi.fn(
    async ({ where, data }: { where: { id: number; userId: null }; data: { userId: number; boundAt: Date } }) => {
      const hit = rows().filter((r) => r.id === where.id && r.userId === where.userId);
      for (const r of hit) {
        if (rows().some((o) => o !== r && o.userId === data.userId)) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
        }
        r.userId = data.userId;
        r.boundAt = data.boundAt;
      }
      return { count: hit.length };
    }
  ),
};
const profile = { findUnique: vi.fn(async () => ({ researchConsentGranted: true as boolean | null })) };
// 綁定紀錄：每次綁定成功寫一筆（解除綁定時助理那邊寫 unboundAt）
type Binding = { participantId: number; userId: number; boundAt: Date };
const bindings = () => mocks.bindings as Binding[];
const participantBinding = {
  findFirst: vi.fn(async ({ where }: { where: { participantId: number; userId: number } }) => {
    const mine = bindings()
      .filter((b) => b.participantId === where.participantId && b.userId === where.userId)
      .sort((a, b) => a.boundAt.getTime() - b.boundAt.getTime());
    return mine[0] ? { boundAt: mine[0].boundAt } : null;
  }),
  create: vi.fn(async ({ data }: { data: Binding }) => {
    bindings().push(data);
    return data;
  }),
};
const db = {
  participant,
  profile,
  participantBinding,
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
};
vi.mock("@/lib/db", () => ({ db }));

const { POST } = await import("./route");

function f01(over: Partial<Row> = {}): Row {
  return { id: 1, studyId: "F01", userId: null, status: "enrolled", contactPhone: "0912-345-678", boundAt: null, ...over };
}

function post(body: unknown) {
  return new Request("http://localhost/api/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/join", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rows = [f01()];
    mocks.bindings = [];
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    mocks.checkRateLimit.mockResolvedValue({ ok: true, retryAfterSeconds: 0 });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("規格範例表：綁定結果", () => {
    it("未綁定、電話 0912345678、輸入 F01／678：綁定成功並記下綁定時間", async () => {
      mocks.rows = [f01({ contactPhone: "0912345678" })];
      const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toEqual({ ok: true });
      expect(rows()[0].userId).toBe(7);
      expect(rows()[0].boundAt).toBeInstanceOf(Date);
    });

    it("輸入 F01／679：一般失敗（mismatch），沒有綁", async () => {
      mocks.rows = [f01({ contactPhone: "0912345678" })];
      const res = await POST(post({ studyId: "F01", phoneLast3: "679" }));
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({ error: "mismatch" });
      expect(rows()[0].userId).toBeNull();
    });

    it("已綁給別的帳號、輸入 F01／678：請聯絡研究團隊（contact_team）", async () => {
      mocks.rows = [f01({ userId: 99, contactPhone: "0912345678" })];
      const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({ error: "contact_team" });
      expect(rows()[0].userId).toBe(99);
    });

    it("已退出、未綁定、輸入 F01／678：請聯絡研究團隊（contact_team）", async () => {
      mocks.rows = [f01({ status: "withdrawn", contactPhone: "0912345678" })];
      const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({ error: "contact_team" });
      expect(rows()[0].userId).toBeNull();
    });

    it("編號不存在 F99／678：一般失敗（mismatch）", async () => {
      const res = await POST(post({ studyId: "F99", phoneLast3: "678" }));
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({ error: "mismatch" });
    });
  });

  it("編號不存在與末 3 碼錯誤回完全相同的內容，看不出哪些編號存在", async () => {
    const wrongDigits = await POST(post({ studyId: "F01", phoneLast3: "000" }));
    const unknownId = await POST(post({ studyId: "F99", phoneLast3: "000" }));
    expect(wrongDigits.status).toBe(unknownId.status);
    expect(await wrongDigits.json()).toEqual(await unknownId.json());
  });

  it("沒輸入末 3 碼就無法從回應得知編號已被綁走（已綁的編號配錯碼仍回 mismatch）", async () => {
    mocks.rows = [f01({ userId: 99 })];
    const res = await POST(post({ studyId: "F01", phoneLast3: "000" }));
    await expect(res.json()).resolves.toEqual({ error: "mismatch" });
  });

  it("輸入 ' f01 ' 與 '678'（有空白、小寫）：比對正規化後的編號，電話 0912-345-678 的非數字字元略過", async () => {
    const res = await POST(post({ studyId: " f01 ", phoneLast3: " 678 " }));
    expect(res.status).toBe(200);
    expect(rows()[0].userId).toBe(7);
  });

  it("名單裡沒有電話時，任何末 3 碼都綁不上", async () => {
    mocks.rows = [f01({ contactPhone: null }), f01({ id: 2, studyId: "F02", contactPhone: "12" })];
    expect((await POST(post({ studyId: "F01", phoneLast3: "000" }))).status).toBe(409);
    expect((await POST(post({ studyId: "F02", phoneLast3: "012" }))).status).toBe(409);
    expect(rows().every((r) => r.userId === null)).toBe(true);
  });

  describe("輸入不合格式：回 400 invalid_input，不計次數、不查名單", () => {
    it.each([
      ["編號空白", { studyId: "   ", phoneLast3: "678" }],
      ["缺編號", { phoneLast3: "678" }],
      ["末碼只有 2 碼", { studyId: "F01", phoneLast3: "67" }],
      ["末碼 4 碼", { studyId: "F01", phoneLast3: "5678" }],
      ["末碼含字母", { studyId: "F01", phoneLast3: "67a" }],
      ["末碼不是字串", { studyId: "F01", phoneLast3: 678 }],
      ["編號不是字串", { studyId: 1, phoneLast3: "678" }],
    ])("%s", async (_name, body) => {
      const res = await POST(post(body));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual({ error: "invalid_input" });
      expect(mocks.checkRateLimit).not.toHaveBeenCalled();
      expect(participant.findUnique).not.toHaveBeenCalled();
    });

    it("body 不是 JSON、沒有 body", async () => {
      expect((await POST(post("not json"))).status).toBe(400);
      expect((await POST(post(""))).status).toBe(400);
      expect(participant.updateMany).not.toHaveBeenCalled();
    });
  });

  it("沒登入回 401，不碰資料庫與次數", async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
    expect(res.status).toBe(401);
    expect(participant.findUnique).not.toHaveBeenCalled();
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
  });

  describe("這個帳號已經綁過", () => {
    it("再輸入別的編號：already_bound，不計次數、不動名單", async () => {
      mocks.rows = [f01({ userId: 7 }), f01({ id: 2, studyId: "F02", contactPhone: "0987-654-321" })];
      const res = await POST(post({ studyId: "F02", phoneLast3: "321" }));
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({ error: "already_bound" });
      expect(mocks.checkRateLimit).not.toHaveBeenCalled();
      expect(rows()[1].userId).toBeNull();
    });

    it("重複送出同一個編號：視為成功，不再計次數", async () => {
      mocks.rows = [f01({ userId: 7 })];
      const res = await POST(post({ studyId: "f01", phoneLast3: "678" }));
      expect(res.status).toBe(200);
      expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    });
  });

  describe("失敗次數上限：每個帳號 15 分鐘 5 次", () => {
    it("用政策 joinBindPerUser（5 次／900 秒），鍵是 join:user:<帳號編號>", async () => {
      await POST(post({ studyId: "F01", phoneLast3: "000" }));
      expect(mocks.checkRateLimit).toHaveBeenCalledWith("join:user:7", 5, 900);
    });

    it("第 6 次回 429 與等待秒數，而且不比對編號（就算這次輸入是對的）", async () => {
      const attempts: boolean[] = [];
      let count = 0;
      mocks.checkRateLimit.mockImplementation(async (key: string) => {
        if (!key.startsWith("join:user:")) return { ok: true, retryAfterSeconds: 0 };
        count += 1;
        attempts.push(count <= 5);
        return count <= 5 ? { ok: true, retryAfterSeconds: 0 } : { ok: false, retryAfterSeconds: 540 };
      });

      for (let i = 0; i < 5; i++) {
        const res = await POST(post({ studyId: "F01", phoneLast3: "00" + i }));
        expect(res.status).toBe(409);
      }
      participant.findUnique.mockClear();
      const sixth = await POST(post({ studyId: "F01", phoneLast3: "678" }));

      expect(sixth.status).toBe(429);
      await expect(sixth.json()).resolves.toEqual({ error: "rate_limited", retryAfterSeconds: 540 });
      // 被鎖時只查了「這個帳號有沒有綁過」，沒有用輸入的編號查名單
      expect(participant.findUnique).toHaveBeenCalledTimes(1);
      expect(participant.findUnique.mock.calls[0][0]).toEqual({ where: { userId: 7 }, select: { studyId: true } });
      expect(rows()[0].userId).toBeNull();
    });
  });

  describe("失敗次數上限：每個研究編號 24 小時 10 次（不分帳號）", () => {
    it("用政策 joinBindPerStudyId（10 次／86400 秒），鍵是 join:study:<整理後的研究編號>，在每帳號上限之後才扣", async () => {
      await POST(post({ studyId: " f01 ", phoneLast3: "000" }));
      expect(mocks.checkRateLimit.mock.calls.map((c) => c[0])).toEqual(["join:user:7", "join:study:F01"]);
      expect(mocks.checkRateLimit).toHaveBeenCalledWith("join:study:F01", 10, 86400);
    });

    it("換很多個帳號輪流猜同一個編號：第 11 次起回 429，而且不比對編號（就算這次輸入是對的）", async () => {
      let perStudy = 0;
      mocks.checkRateLimit.mockImplementation(async (key: string) => {
        if (!key.startsWith("join:study:")) return { ok: true, retryAfterSeconds: 0 };
        perStudy += 1;
        return perStudy <= 10 ? { ok: true, retryAfterSeconds: 0 } : { ok: false, retryAfterSeconds: 80000 };
      });
      for (let i = 0; i < 10; i++) {
        mocks.auth.mockResolvedValueOnce({ user: { id: String(100 + i) } });
        expect((await POST(post({ studyId: "F01", phoneLast3: "00" + i }))).status).toBe(409);
      }
      participant.findUnique.mockClear();
      mocks.auth.mockResolvedValueOnce({ user: { id: "200" } });
      const eleventh = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(eleventh.status).toBe(429);
      await expect(eleventh.json()).resolves.toEqual({ error: "rate_limited", retryAfterSeconds: 80000 });
      expect(participant.findUnique).toHaveBeenCalledTimes(1);
      expect(rows()[0].userId).toBeNull();
    });

    it("編號不存在也照樣計數、回一樣的結果，看不出哪些編號存在", async () => {
      await POST(post({ studyId: "F99", phoneLast3: "000" }));
      expect(mocks.checkRateLimit).toHaveBeenCalledWith("join:study:F99", 10, 86400);
    });
  });

  describe("研究編號格式（在扣限流次數之前檢查）", () => {
    it.each(["A".repeat(21), "F01;DROP", "編號一", "F_01", ""])("整理後不是 1～20 個英數或連字號（%j）：回 400 invalid_input，不扣次數也不查名單", async (studyId) => {
      const res = await POST(post({ studyId, phoneLast3: "678" }));
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toEqual({ error: "invalid_input" });
      expect(mocks.checkRateLimit).not.toHaveBeenCalled();
      expect(participant.findUnique).not.toHaveBeenCalled();
    });

    it.each(["A01", "TEST-001", " test-001 ", "E2E-F01-DESKTOP", "A".repeat(20)])("合理的編號照常往下比對（%j）", async (studyId) => {
      const res = await POST(post({ studyId, phoneLast3: "000" }));
      expect(res.status).toBe(409);
      expect(mocks.checkRateLimit).toHaveBeenCalledTimes(2);
    });
  });

  describe("解除綁定後重綁", () => {
    it("同一個帳號重綁同一個編號：綁定時間沿用第一次的（舊活動不會從匯出消失），綁定紀錄多一筆", async () => {
      const first = new Date("2026-12-01T02:00:00Z");
      mocks.bindings = [{ participantId: 1, userId: 7, boundAt: first }];
      const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(res.status).toBe(200);
      expect(rows()[0].userId).toBe(7);
      expect(rows()[0].boundAt?.toISOString()).toBe(first.toISOString());
      expect(bindings()).toHaveLength(2);
      expect(bindings()[1].boundAt.getTime()).toBeGreaterThan(first.getTime());
    });

    it("換成別的帳號綁這個編號：從這次綁定起算，不沿用前一個帳號的時間", async () => {
      mocks.bindings = [{ participantId: 1, userId: 99, boundAt: new Date("2026-12-01T02:00:00Z") }];
      await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(rows()[0].userId).toBe(7);
      expect(rows()[0].boundAt!.getTime()).toBeGreaterThan(new Date("2026-12-20T00:00:00Z").getTime());
    });

    it("第一次綁定：寫一筆綁定紀錄，時間和受測者的綁定時間相同", async () => {
      await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(bindings()).toEqual([{ participantId: 1, userId: 7, boundAt: rows()[0].boundAt }]);
    });
  });

  describe("同時操作", () => {
    it("兩個帳號同時綁同一個編號：只有一個成功，另一個被告知聯絡研究團隊", async () => {
      mocks.auth
        .mockResolvedValueOnce({ user: { id: "7" } })
        .mockResolvedValueOnce({ user: { id: "8" } });

      const results = await Promise.all([
        POST(post({ studyId: "F01", phoneLast3: "678" })),
        POST(post({ studyId: "F01", phoneLast3: "678" })),
      ]);
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 409]);
      const loser = results.find((r) => r.status === 409)!;
      await expect(loser.json()).resolves.toEqual({ error: "contact_team" });
      expect(rows()[0].userId === 7 || rows()[0].userId === 8).toBe(true);
    });

    it("更新用條件式 updateMany（id＋userId 為空），不是先讀再整筆寫", async () => {
      await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(participant.updateMany).toHaveBeenCalledWith({
        where: { id: 1, userId: null },
        data: { userId: 7, boundAt: expect.any(Date) },
      });
    });

    it("同一個帳號同時送兩次相同編號：兩次都回成功，只綁一次", async () => {
      const results = await Promise.all([
        POST(post({ studyId: "F01", phoneLast3: "678" })),
        POST(post({ studyId: "F01", phoneLast3: "678" })),
      ]);
      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(rows()[0].userId).toBe(7);
    });

    it("同一個帳號同時綁兩個不同編號：唯一限制擋下第二個，回 already_bound", async () => {
      mocks.rows = [f01(), f01({ id: 2, studyId: "F02", contactPhone: "0987-654-321" })];
      // 兩個請求都在「這個帳號尚未綁定」時通過檢查，再各自寫入
      participant.findUnique.mockImplementationOnce(async () => null).mockImplementationOnce(async () => null);
      const results = await Promise.all([
        POST(post({ studyId: "F01", phoneLast3: "678" })),
        POST(post({ studyId: "F02", phoneLast3: "321" })),
      ]);
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 409]);
      const failed = results.find((r) => r.status === 409)!;
      await expect(failed.json()).resolves.toEqual({ error: "already_bound" });
      expect(rows().filter((r) => r.userId === 7)).toHaveLength(1);
    });
  });

  it("還沒完成線上研究同意（或婉拒）：回 403 consent_required，不碰名單也不扣次數", async () => {
    for (const granted of [null, false]) {
      profile.findUnique.mockResolvedValueOnce({ researchConsentGranted: granted });
      const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
      expect(res.status).toBe(403);
      await expect(res.json()).resolves.toEqual({ error: "consent_required" });
    }
    profile.findUnique.mockResolvedValueOnce(null as never);
    expect((await POST(post({ studyId: "F01", phoneLast3: "678" }))).status).toBe(403);
    expect(participant.updateMany).not.toHaveBeenCalled();
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(rows()[0].userId).toBeNull();
  });

  it("資料庫出錯：回 500 server_error，不洩漏細節", async () => {
    participant.findUnique.mockRejectedValueOnce(new Error("db down"));
    const res = await POST(post({ studyId: "F01", phoneLast3: "678" }));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "server_error" });
  });
});
