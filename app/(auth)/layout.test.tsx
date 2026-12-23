import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), findUnique: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.findUnique } } }));
vi.mock("@/components/layout/Navbar", () => ({
  default: ({ user }: { user: { emailAddress?: string | null } | null }) => (
    <div data-component="navbar" data-state={user ? "signed-in" : "signed-out"} data-email={user?.emailAddress ?? ""} />
  ),
}));
vi.mock("@/components/layout/Footer", () => ({ default: () => <div data-component="footer" /> }));

const { default: AuthLayout } = await import("./layout");

describe("登入註冊頁的版面：用全站導覽列與頁尾（研究者 2026-11-18 定案）", () => {
  beforeEach(() => {
    mocks.auth.mockReset();
    mocks.findUnique.mockReset();
  });
  const html = async () => renderToStaticMarkup(await AuthLayout({ children: <p>表單</p> }));

  it("沒登入：導覽列是未登入狀態，內容放在 main 裡，後面接頁尾", async () => {
    mocks.auth.mockResolvedValue(null);
    const out = await html();
    expect(out).toContain('data-component="navbar" data-state="signed-out"');
    expect(out).toMatch(/<main class="tw-authmain"><p>表單<\/p><\/main>/);
    expect(out.indexOf("tw-authmain")).toBeLessThan(out.indexOf('data-component="footer"'));
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("已登入的人點進來：導覽列照樣顯示登入狀態", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "9" } });
    mocks.findUnique.mockResolvedValue({ emailAddress: "a@example.com", phoneNumber: null, isAdmin: false });
    expect(await html()).toContain('data-state="signed-in" data-email="a@example.com"');
  });

  it("資料庫連不上：頁面照常可用（當作沒登入），不會整頁出錯", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "9" } });
    mocks.findUnique.mockRejectedValue(new Error("db down"));
    const out = await html();
    expect(out).toContain('data-state="signed-out"');
    expect(out).toContain("<p>表單</p>");
  });
});
