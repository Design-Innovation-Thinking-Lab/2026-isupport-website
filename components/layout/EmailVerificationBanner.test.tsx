/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EmailVerificationBanner from "./EmailVerificationBanner";

describe("Email 尚未驗證的橫幅", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const button = (name: string) => [...container.querySelectorAll("button")].find((b) => (b.textContent || b.getAttribute("aria-label")) === name)!;

  it("寫明尚未驗證，有「重寄驗證信」與有名稱的「關閉」按鈕，用淡藍橫幅而不是警告黃", async () => {
    await act(async () => root.render(<EmailVerificationBanner />));
    expect(container.textContent).toContain("您的電子信箱尚未驗證，部分功能（如重設密碼）將無法使用。");
    expect(button("重寄驗證信")).toBeTruthy();
    expect(button("關閉").getAttribute("aria-label")).toBe("關閉");
    expect(container.querySelector(".tw-banner")).toBeTruthy();
    expect(container.innerHTML).not.toContain("#fef9f0");
  });

  it("重寄成功後換成「驗證信已寄出，請至信箱查收」，並由報讀軟體念出", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    await act(async () => root.render(<EmailVerificationBanner />));
    await act(async () => button("重寄驗證信").click());
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/verify-email/send", { method: "POST" });
    expect(container.querySelector('[role="status"]')?.textContent).toBe("驗證信已寄出，請至信箱查收");
    expect(button("重寄驗證信")).toBeUndefined();
  });

  it("重寄失敗時按鈕改寫「寄送失敗，再試一次」，可以再按", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    await act(async () => root.render(<EmailVerificationBanner />));
    await act(async () => button("重寄驗證信").click());
    expect(button("寄送失敗，再試一次")).toBeTruthy();
    expect(button("寄送失敗，再試一次").disabled).toBe(false);
  });

  it("按關閉後橫幅消失", async () => {
    await act(async () => root.render(<EmailVerificationBanner />));
    await act(async () => button("關閉").click());
    expect(container.querySelector(".tw-banner")).toBeNull();
  });
});
