import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const findUnique = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: () => auth() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: (a: unknown) => findUnique(a) } } }));

const { requireResearchStaff, isResearchStaffUser } = await import("./require-research-staff");

describe("requireResearchStaff（研究助理後台權限）", () => {
  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
  });

  it("沒登入回 401，也不查資料庫", async () => {
    auth.mockResolvedValue(null);
    const guard = await requireResearchStaff();
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("一般使用者回 403（以資料庫為準）", async () => {
    auth.mockResolvedValue({ user: { id: "7", isAdmin: true } });
    findUnique.mockResolvedValue({ id: 7, isAdmin: false, isResearchStaff: false });
    const guard = await requireResearchStaff();
    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(403);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("資料庫查不到使用者回 403", async () => {
    auth.mockResolvedValue({ user: { id: "7" } });
    findUnique.mockResolvedValue(null);
    const guard = await requireResearchStaff();
    expect(guard.ok).toBe(false);
  });

  it("研究助理通過", async () => {
    auth.mockResolvedValue({ user: { id: "8" } });
    findUnique.mockResolvedValue({ id: 8, isAdmin: false, isResearchStaff: true });
    const guard = await requireResearchStaff();
    expect(guard.ok).toBe(true);
  });

  it("管理員也通過", async () => {
    auth.mockResolvedValue({ user: { id: "9" } });
    findUnique.mockResolvedValue({ id: 9, isAdmin: true, isResearchStaff: false });
    const guard = await requireResearchStaff();
    expect(guard.ok).toBe(true);
  });

  it("isResearchStaffUser 對 null 欄位回 false", () => {
    expect(isResearchStaffUser({ isAdmin: null, isResearchStaff: null })).toBe(false);
    expect(isResearchStaffUser(null)).toBe(false);
  });
});
