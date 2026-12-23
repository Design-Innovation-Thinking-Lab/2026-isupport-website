import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({
  db: { pageView: { findFirst: mocks.findFirst, create: mocks.create } },
}));

const { POST } = await import("./route");

function post(body: unknown, contentType = "application/json") {
  return new Request("http://localhost/api/track/page-view", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/track/page-view", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    mocks.findFirst.mockResolvedValue(null);
    mocks.create.mockResolvedValue({ id: 1 });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("已登入的人開照顧資源頁：去掉查詢字串後記一筆，回 204", async () => {
    const res = await POST(post({ path: "/resources/goal/foreign?region=taipei" }));
    expect(res.status).toBe(204);
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith({ data: { userId: 7, path: "/resources/goal/foreign" } });
  });

  it("sendBeacon 常以 text/plain 送出，照樣讀得到", async () => {
    const res = await POST(post({ path: "/lessons/12" }, "text/plain;charset=UTF-8"));
    expect(res.status).toBe(204);
    expect(mocks.create).toHaveBeenCalledWith({ data: { userId: 7, path: "/lessons/12" } });
  });

  it("不在白名單的頁面（/member、/research、/resourcesx）不記，仍回 204", async () => {
    for (const path of ["/member", "/research", "/resourcesx"]) {
      const res = await POST(post({ path }));
      expect(res.status, path).toBe(204);
    }
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("沒登入的人開 /resources：不記、不查資料庫，回 204", async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await POST(post({ path: "/resources" }));
    expect(res.status).toBe(204);
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("登入狀態裡沒有可用的使用者編號也不記", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "abc" } });
    const res = await POST(post({ path: "/resources" }));
    expect(res.status).toBe(204);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("同一人同一頁 10 秒內已有紀錄：不再記", async () => {
    mocks.findFirst.mockResolvedValue({ id: 99 });
    const res = await POST(post({ path: "/lessons/3" }));
    expect(res.status).toBe(204);
    expect(mocks.create).not.toHaveBeenCalled();
    const where = mocks.findFirst.mock.calls[0][0].where;
    expect(where.userId).toBe(7);
    expect(where.path).toBe("/lessons/3");
    const windowMs = Date.now() - where.createdAt.gte.getTime();
    expect(windowMs).toBeGreaterThanOrEqual(9_000);
    expect(windowMs).toBeLessThanOrEqual(11_000);
  });

  it("連續兩次回報同一頁（第二次查到第一次的紀錄）只留一筆", async () => {
    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 });
    await POST(post({ path: "/lessons/3" }));
    await POST(post({ path: "/lessons/3" }));
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("不是 JSON、沒有 body、沒有 path 都回 204 且不寫入", async () => {
    for (const body of ["not json", "", "{}", '{"path":123}', "null"]) {
      const res = await POST(post(body));
      expect(res.status, body).toBe(204);
    }
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("寫入失敗仍回 204，只在主控台留錯誤", async () => {
    mocks.create.mockRejectedValue(new Error("db down"));
    const res = await POST(post({ path: "/resources" }));
    expect(res.status).toBe(204);
    expect(console.error).toHaveBeenCalled();
  });

  it("查詢重複紀錄失敗、登入檢查失敗也回 204", async () => {
    mocks.findFirst.mockRejectedValue(new Error("db down"));
    expect((await POST(post({ path: "/resources" }))).status).toBe(204);
    mocks.auth.mockRejectedValue(new Error("auth down"));
    expect((await POST(post({ path: "/resources" }))).status).toBe(204);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
