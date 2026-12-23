import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 管理後台要登入、要資料庫：用假的登入狀態與資料庫資料，驗證頂欄分頁與權限轉址。
const mocks = vi.hoisted(() => ({
  pathname: "/admin",
  auth: vi.fn(),
  findUnique: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error("REDIRECT:" + to);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.findUnique } } }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, usePathname: () => mocks.pathname }));

const { default: AdminLayout } = await import("./layout");

describe("管理後台頂欄導覽", () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ user: { id: "1" } });
    mocks.findUnique.mockReset().mockResolvedValue({ id: 1, isAdmin: true });
    mocks.redirect.mockClear();
    mocks.pathname = "/admin";
  });

  it("頂欄有六個分頁、回前台與退出後台，沒有 emoji", async () => {
    const out = renderToStaticMarkup(await AdminLayout({ children: null }));
    for (const label of ["總覽", "使用者", "課程管理", "照顧資源", "數據分析", "研究助理後台", "回前台", "退出後台"]) {
      expect(out, label).toContain(label);
    }
    expect(out).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(out).toContain('action="/api/auth/signout"');
  });

  it("目前所在的分頁標成 aria-current，其他分頁沒有", async () => {
    mocks.pathname = "/admin/users/5";
    const out = renderToStaticMarkup(await AdminLayout({ children: null }));
    expect(out).toMatch(/aria-current="page"[^>]*>使用者<\/a>/);
    expect(out.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("管理員在導覽裡看得到「研究助理後台」，連到 /research", async () => {
    const out = renderToStaticMarkup(await AdminLayout({ children: null }));
    expect(out).toMatch(/<a[^>]*href="\/research"[^>]*>[^<]*研究助理後台<\/a>/);
  });

  it("沒登入的人被帶到登入頁，不查資料庫", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(AdminLayout({ children: null })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("不是管理員的人被帶回首頁，不會看到導覽", async () => {
    mocks.findUnique.mockResolvedValue({ id: 1, isAdmin: false });
    await expect(AdminLayout({ children: null })).rejects.toThrow("REDIRECT:/");
  });
});
