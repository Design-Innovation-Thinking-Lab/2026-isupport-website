// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendGAEvent = vi.fn();
vi.mock("@next/third-parties/google", () => ({ sendGAEvent: (...args: unknown[]) => sendGAEvent(...args) }));

const { default: GaClickTracker } = await import("./GaClickTracker");

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("GaClickTracker（全站點擊監聽）", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST");
    sendGAEvent.mockReset();
    window.history.pushState({}, "", "/resources/goal/care?x=1");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<GaClickTracker />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    vi.unstubAllEnvs();
  });

  function click(html: string) {
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.appendChild(host);
    const el = host.querySelector("span") ?? host.querySelector("a")!;
    el.addEventListener("click", (e) => e.preventDefault());
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }

  it("點撥打 1966 送 click_call，page 不含查詢字串", () => {
    click('<a href="tel:1966"><span>撥打</span></a>');
    expect(sendGAEvent).toHaveBeenCalledWith("event", "click_call", { category: "1966", page: "/resources/goal/care" });
  });

  it("電話連結有 data-ga-category 就用它", () => {
    click('<a href="tel:0227376789" data-ga-category="dementia_unit">撥打</a>');
    expect(sendGAEvent).toHaveBeenCalledWith("event", "click_call", { category: "dementia_unit", page: "/resources/goal/care" });
  });

  it("點官方申請連結送 click_apply", () => {
    click('<a href="https://example.gov.tw" data-ga="apply" data-ga-service="ltc" data-ga-city="taipei">線上申請</a>');
    expect(sendGAEvent).toHaveBeenCalledWith("event", "click_apply", { service: "ltc", city: "taipei", page: "/resources/goal/care" });
  });

  it("一般連結不送事件", () => {
    click('<a href="/modules">照顧指南</a>');
    expect(sendGAEvent).not.toHaveBeenCalled();
  });
});
