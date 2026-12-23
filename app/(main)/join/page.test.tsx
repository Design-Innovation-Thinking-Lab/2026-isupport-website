import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  participantFind: vi.fn(),
  profileFind: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error("REDIRECT:" + to);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db", () => ({
  db: { participant: { findUnique: mocks.participantFind }, profile: { findUnique: mocks.profileFind } },
}));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/join",
}));

const { default: JoinPage } = await import("./page");

const render = async (error?: string) =>
  renderToStaticMarkup(await JoinPage({ searchParams: Promise.resolve(error ? { error } : {}) }));

describe("/join 收案入口", () => {
  beforeEach(() => {
    mocks.auth.mockReset();
    mocks.participantFind.mockReset().mockResolvedValue(null);
    mocks.profileFind.mockReset().mockResolvedValue({ researchConsentGranted: true });
  });

  it("按過「暫不參與」的人：進頁就看到重新閱讀研究說明的入口", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    mocks.profileFind.mockResolvedValue({ researchConsentGranted: false });
    const out = await render();
    expect(out).toContain("您先前選擇不參與研究。若想加入，請按下方按鈕重新閱讀研究說明。");
    expect(out).toContain("重新閱讀研究說明</button>");
    expect(mocks.profileFind).toHaveBeenCalledWith({ where: { userId: 7 }, select: { researchConsentGranted: true } });
  });

  it("已同意或還沒回應的人：頁面沒有重新同意的入口", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    for (const granted of [true, null]) {
      mocks.profileFind.mockResolvedValue({ researchConsentGranted: granted });
      expect(await render()).not.toContain("重新閱讀研究說明");
    }
    mocks.profileFind.mockRejectedValue(new Error("db down"));
    expect(await render()).not.toContain("重新閱讀研究說明");
  });

  it("未登入：顯示 LINE 登入按鈕，不查名單", async () => {
    mocks.auth.mockResolvedValue(null);
    const out = await render();
    expect(out).toContain("使用 LINE 登入");
    expect(out).toContain('action="/api/line-login"');
    expect(out).toContain('name="target" value="join"');
    expect(out).not.toContain("研究編號</label>");
    expect(mocks.participantFind).not.toHaveBeenCalled();
  });

  it("LINE 未設定時顯示提示", async () => {
    mocks.auth.mockResolvedValue(null);
    expect(await render("line_not_configured")).toContain("LINE 登入暫時無法使用");
  });

  it("已登入未綁定：顯示研究編號與電話末 3 碼表單", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    const out = await render();
    expect(out).toContain("研究編號</label>");
    expect(out).toContain("聯絡電話最後 3 碼</label>");
    expect(mocks.participantFind).toHaveBeenCalledWith({ where: { userId: 7 }, select: { id: true } });
  });

  it("已綁定：直接到會員頁", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    mocks.participantFind.mockResolvedValue({ id: 1 });
    await expect(JoinPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/member");
  });
});
