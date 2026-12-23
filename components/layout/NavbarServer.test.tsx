import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 導覽列的後台入口看資料庫查到的使用者，不看登入憑證（session）裡的欄位。
const mocks = vi.hoisted(() => ({ findUnique: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.findUnique } } }));
vi.mock("./Navbar", () => ({
  default: ({ user }: { user: { isAdmin?: boolean; isResearchStaff?: boolean } | null }) => (
    <nav
      data-admin={String(user?.isAdmin)}
      data-research={String(user?.isResearchStaff)}
      data-signed-in={String(user !== null)}
    />
  ),
}));

const { default: NavbarServer } = await import("./NavbarServer");

const base = { emailAddress: "a@example.com", phoneNumber: null };

describe("NavbarServer 把資料庫裡的身分交給導覽列", () => {
  beforeEach(() => mocks.findUnique.mockReset());

  it("資料庫說是研究助理：導覽列拿到 isResearchStaff 為 true", async () => {
    mocks.findUnique.mockResolvedValue({ ...base, isAdmin: false, isResearchStaff: true });
    const out = renderToStaticMarkup(await NavbarServer({ userId: 7 }));
    expect(out).toContain('data-research="true"');
    expect(out).toContain('data-admin="false"');
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("資料庫說是一般使用者（欄位為空值）：兩個身分都是 false", async () => {
    mocks.findUnique.mockResolvedValue({ ...base, isAdmin: null, isResearchStaff: null });
    const out = renderToStaticMarkup(await NavbarServer({ userId: 7 }));
    expect(out).toContain('data-research="false"');
    expect(out).toContain('data-admin="false"');
  });

  it("沒登入：不查資料庫，不給導覽列任何使用者資料", async () => {
    expect(renderToStaticMarkup(await NavbarServer({ userId: null }))).toContain('data-signed-in="false"');
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("資料庫裡查不到這個人：不給導覽列任何使用者資料", async () => {
    mocks.findUnique.mockResolvedValue(null);
    expect(renderToStaticMarkup(await NavbarServer({ userId: 7 }))).toContain('data-signed-in="false"');
  });
});
