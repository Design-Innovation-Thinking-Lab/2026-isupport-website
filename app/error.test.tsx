/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { default: ErrorPage } = await import("./error");

describe("錯誤頁（資料庫連不上等頁面載入失敗時顯示）", () => {
  let container: HTMLDivElement;
  let root: Root;
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  const render = (reset = vi.fn(), error = new Error("connect ECONNREFUSED 127.0.0.1:5433")) =>
    act(async () => root.render(<ErrorPage error={error} reset={reset} />));

  it("只有一個 h1，寫明這一頁暫時打不開，並給重新載入、回首頁、撥 1966 三條路", async () => {
    await render();
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toBe("這一頁暫時打不開");
    const buttons = [...container.querySelectorAll("button")].map((b) => b.textContent);
    expect(buttons).toEqual(["重新載入這一頁"]);
    expect(container.querySelector('a[href="/"]:not(.tw-logo)')?.textContent).toBe("回到首頁");
    expect(container.querySelector('a[href="tel:1966"]')?.textContent).toContain("撥打 1966 長照專線");
  });

  it("站名連結回首頁，報讀軟體讀得到站名", async () => {
    await render();
    const logo = container.querySelector("a.tw-logo")!;
    expect(logo.getAttribute("href")).toBe("/");
    expect(logo.textContent).toContain("TW iSupport");
  });

  it("按「重新載入這一頁」會呼叫 Next 給的 reset", async () => {
    const reset = vi.fn();
    await render(reset);
    await act(async () => container.querySelector<HTMLButtonElement>("button")!.click());
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("不把系統的錯誤訊息秀給使用者，只寫進主控台", async () => {
    await render();
    expect(container.textContent).not.toContain("ECONNREFUSED");
    expect(consoleError).toHaveBeenCalledWith("[error.tsx] 頁面載入失敗", expect.any(Error));
  });

  it("錯誤訊息區是 alert，報讀軟體會立刻念出", async () => {
    await render();
    expect(container.querySelector('[role="alert"] h1')).toBeTruthy();
  });
});
