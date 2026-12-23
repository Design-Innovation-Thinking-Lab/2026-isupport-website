import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 研究助理後台的頁面守門與頂欄：用假的登入狀態與資料庫資料。
const mocks = vi.hoisted(() => ({
  pathname: "/research",
  auth: vi.fn(),
  findUnique: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error("REDIRECT:" + to);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth, signOut: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.findUnique } } }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, usePathname: () => mocks.pathname }));

const { default: ResearchLayout } = await import("./layout");

describe("研究助理後台頂欄與守門", () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ user: { id: "3" } });
    mocks.findUnique.mockReset().mockResolvedValue({ id: 3, isAdmin: false, isResearchStaff: true });
    mocks.redirect.mockClear();
    mocks.pathname = "/research";
  });

  it("研究助理看得到「受測者追蹤」分頁、回到網站與登出", async () => {
    const out = renderToStaticMarkup(await ResearchLayout({ children: <p>內容</p> }));
    expect(out).toMatch(/aria-current="page"[^>]*>受測者追蹤<\/a>/);
    expect(out).toContain("回到網站");
    expect(out).toContain("登出");
    expect(out).toContain("內容");
  });

  it("在受測者詳細頁時，「受測者追蹤」仍標成目前所在", async () => {
    mocks.pathname = "/research/participants/4";
    const out = renderToStaticMarkup(await ResearchLayout({ children: null }));
    expect(out).toMatch(/aria-current="page"[^>]*>受測者追蹤<\/a>/);
  });

  it("管理員也能進", async () => {
    mocks.findUnique.mockResolvedValue({ id: 3, isAdmin: true, isResearchStaff: false });
    expect(renderToStaticMarkup(await ResearchLayout({ children: null }))).toContain("受測者追蹤");
  });

  it("沒登入的人被帶到登入頁，不查資料庫", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(ResearchLayout({ children: null })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("一般使用者被帶回首頁，只信資料庫不信登入憑證裡的欄位", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "3", isAdmin: true, isResearchStaff: true } });
    mocks.findUnique.mockResolvedValue({ id: 3, isAdmin: false, isResearchStaff: false });
    await expect(ResearchLayout({ children: null })).rejects.toThrow("REDIRECT:/");
  });
});
