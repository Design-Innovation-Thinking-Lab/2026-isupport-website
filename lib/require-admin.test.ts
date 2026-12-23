import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const findUnique = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: () => auth() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: (a: unknown) => findUnique(a) } } }));

const { requireAdmin, isCurrentUserAdmin } = await import("./require-admin");

describe("requireAdmin（後台權限共用檢查）", () => {
  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
  });

  it("沒登入回 401 Unauthorized，也不查資料庫", async () => {
    auth.mockResolvedValue(null);
    const guard = await requireAdmin();
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(401);
    expect(await guard.response.json()).toEqual({ error: "Unauthorized" });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("沒登入時指定 anonymousStatus: 403，回 403 Forbidden（舊的主題、課程、資源路由維持原樣）", async () => {
    auth.mockResolvedValue({ user: {} });
    const guard = await requireAdmin({ anonymousStatus: 403 });
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(403);
    expect(await guard.response.json()).toEqual({ error: "Forbidden" });
  });

  it("已登入但資料庫裡不是管理員，回 403 Forbidden（不信任 session）", async () => {
    auth.mockResolvedValue({ user: { id: "7" } });
    findUnique.mockResolvedValue({ id: 7, isAdmin: false });
    const guard = await requireAdmin();
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(403);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("資料庫查不到這個使用者，回 403", async () => {
    auth.mockResolvedValue({ user: { id: "7" } });
    findUnique.mockResolvedValue(null);
    const guard = await requireAdmin();
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(403);
  });

  it("管理員通過，回傳使用者資料", async () => {
    auth.mockResolvedValue({ user: { id: "7" } });
    findUnique.mockResolvedValue({ id: 7, isAdmin: true });
    const guard = await requireAdmin();
    expect(guard.ok).toBe(true);
    if (!guard.ok) return;
    expect(guard.user.id).toBe(7);
  });
});

describe("isCurrentUserAdmin（頁面用，以資料庫為準）", () => {
  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
  });

  it("沒登入回 false，也不查資料庫", async () => {
    auth.mockResolvedValue(null);
    expect(await isCurrentUserAdmin()).toBe(false);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("管理員回 true；session 裡寫 isAdmin 但資料庫不是，回 false", async () => {
    auth.mockResolvedValue({ user: { id: "7", isAdmin: true } });
    findUnique.mockResolvedValue({ id: 7, isAdmin: true });
    expect(await isCurrentUserAdmin()).toBe(true);
    findUnique.mockResolvedValue({ id: 7, isAdmin: false });
    expect(await isCurrentUserAdmin()).toBe(false);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("只有研究助理身分、查不到使用者，都回 false", async () => {
    auth.mockResolvedValue({ user: { id: "7" } });
    findUnique.mockResolvedValue({ id: 7, isAdmin: false, isResearchStaff: true });
    expect(await isCurrentUserAdmin()).toBe(false);
    findUnique.mockResolvedValue(null);
    expect(await isCurrentUserAdmin()).toBe(false);
  });
});
