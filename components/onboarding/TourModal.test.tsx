/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("gsap", () => ({
  default: {
    fromTo: vi.fn(),
    to: vi.fn(() => ({ kill: vi.fn() })),
    set: vi.fn(),
  },
}));

const research = vi.hoisted(() => ({ enabled: true, demographics: true }));
vi.mock("@/lib/research", () => ({
  get RESEARCH_FLOW_ENABLED() {
    return research.enabled;
  },
  get DEMOGRAPHICS_PROMPT_ENABLED() {
    return research.demographics;
  },
}));

const { default: TourModal } = await import("./TourModal");
const { getByRole } = await import("@/components/ui/test-role");

describe("TourModal research-flow ordering", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    research.enabled = true;
    research.demographics = true;
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    delete (window as unknown as { __researchDone?: boolean }).__researchDone;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function renderWithProfile(profile: Record<string, unknown>) {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      json: async () => profile,
    })));
    await act(async () => {
      root.render(<TourModal />);
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it("waits for the research flow when consent is unanswered", async () => {
    await renderWithProfile({
      tourDone: false,
      researchConsentGranted: null,
      ageBracket: null,
      gender: null,
      educationLevel: null,
    });

    expect(container.textContent).not.toContain("歡迎來到 TW iSupport");

    (window as unknown as { __researchDone?: boolean }).__researchDone = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(container.textContent).toContain("歡迎來到 TW iSupport");
  });

  it("shows the tour without waiting when the research flow is switched off", async () => {
    research.enabled = false;
    await renderWithProfile({
      tourDone: false,
      researchConsentGranted: null,
      ageBracket: null,
      gender: null,
      educationLevel: null,
    });

    expect(container.textContent).toContain("歡迎來到 TW iSupport");
  });

  it("does not wait for demographics after consent while the demographic prompt is off", async () => {
    research.demographics = false;
    await renderWithProfile({
      tourDone: false,
      researchConsentGranted: true,
      ageBracket: null,
      gender: null,
      educationLevel: null,
    });

    expect(container.textContent).toContain("歡迎來到 TW iSupport");
  });

  it("does not wait for another consent decision after a decline", async () => {
    await renderWithProfile({
      tourDone: false,
      researchConsentGranted: false,
    });

    expect(container.textContent).toContain("歡迎來到 TW iSupport");
  });

  describe("新樣式的歡迎視窗與聚光燈", () => {
    const button = (name: string | RegExp) => getByRole(container, "button", name);
    const press = async (name: string | RegExp) => {
      await act(async () => button(name).click());
    };

    beforeEach(() => {
      // 使用者開了「減少動態」：切換立刻完成、不跑 gsap 動畫，內容照樣都看得到
      vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("prefers-reduced-motion"), addEventListener() {}, removeEventListener() {} }));
      Element.prototype.scrollIntoView = vi.fn();
      const cards = document.createElement("div");
      cards.className = "care-entry-list";
      cards.innerHTML = '<a href="/resources/goal/diagnosis">覺得家人怪怪的</a>';
      document.body.appendChild(cards);
    });
    afterEach(() => document.querySelector(".care-entry-list")?.remove());

    it("第一次來的訪客看到新樣式的歡迎視窗，五頁依序看完，聚光燈最後停在三張入口卡", async () => {
      await renderWithProfile({ tourDone: false, researchConsentGranted: false });

      const dialog = container.querySelector("[role=dialog]") as HTMLElement;
      expect(dialog.getAttribute("aria-modal")).toBe("true");
      expect(dialog.classList.contains("tw-tour-card")).toBe(true);
      expect(getByRole(dialog, "heading", "歡迎來到 TW iSupport")).toBeTruthy();
      // 圖示是新版線稿，沒有表情符號
      expect(dialog.querySelector(".tw-gl svg")).toBeTruthy();
      expect(dialog.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(button("第 1 頁").getAttribute("aria-current")).toBe("step");

      for (const title of ["照顧資源", "照顧指南", "常見問題", "準備好了嗎？"]) {
        await press("下一步 →");
        expect(getByRole(dialog, "heading", title)).toBeTruthy();
      }
      expect(button("第 5 頁").getAttribute("aria-current")).toBe("step");
      expect(container.querySelector(".tw-tour-spot")).toBeNull();

      await press("開始使用 →");
      expect(container.querySelector("[role=dialog]")).toBeNull();
      expect(container.querySelector(".tw-tour-spot")).toBeTruthy();
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

      await press("關閉 ×");
      expect(container.querySelector(".tw-tour-spot")).toBeNull();
    });

    // spectra-scenario: line-helper-access / Tour text names the member page and AI replies
    // spectra-scenario: line-helper-access / Tour text names the member page and AI replies / tour wording after the change
    it("歡迎視窗的「常見問題」頁寫明註冊會員可以在會員資料頁加入 LINE 小幫手、由 AI 回覆，不再說「聯繫我們」", async () => {
      await renderWithProfile({ tourDone: false, researchConsentGranted: false });
      const dialog = container.querySelector("[role=dialog]") as HTMLElement;
      for (let i = 0; i < 3; i++) await press("下一步 →");
      expect(getByRole(dialog, "heading", "常見問題")).toBeTruthy();
      const text = dialog.textContent ?? "";
      expect(text).toContain("關於平台使用、照顧指南內容與照護知識的常見問題解答；註冊會員也可以在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。");
      expect(text).toContain("會員資料頁");
      expect(text).toContain("AI");
      expect(text).not.toContain("聯繫我們");
    });

    it("歡迎視窗打開時焦點在視窗裡，按 Tab 不會跑到背後的頁面，按 Esc 關掉後焦點回到原處", async () => {
      const behind = document.createElement("button");
      behind.textContent = "背景的按鈕";
      document.body.appendChild(behind);
      behind.focus();
      await renderWithProfile({ tourDone: false, researchConsentGranted: false });

      const dialog = container.querySelector("[role=dialog]") as HTMLElement;
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(document.activeElement).toBe(getByRole(dialog, "heading", "歡迎來到 TW iSupport"));

      const tab = async (shift = false) => {
        await act(async () => {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: shift, bubbles: true, cancelable: true }));
        });
      };
      // 往後 Tab 到最後一個按鈕，再按一次回到第一個；Shift+Tab 在第一個上則跳到最後一個
      const buttons = [...dialog.querySelectorAll<HTMLElement>("button:not([disabled])")];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      expect(first.textContent).toBe("跳過");
      last.focus();
      await tab();
      expect(document.activeElement).toBe(first);
      await tab(true);
      expect(document.activeElement).toBe(last);
      // 焦點被丟到背景時，拉回視窗裡
      await act(async () => behind.focus());
      expect(dialog.contains(document.activeElement)).toBe(true);

      await act(async () => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(container.querySelector("[role=dialog]")).toBeNull();
      expect(document.activeElement).toBe(behind);
      behind.remove();
    });

    it("開啟前焦點的元素已不在時，關掉歡迎視窗後焦點移到 main", async () => {
      const main = document.createElement("main");
      document.body.appendChild(main);
      const gone = document.createElement("button");
      main.appendChild(gone);
      gone.focus();
      await renderWithProfile({ tourDone: false, researchConsentGranted: false });
      gone.remove();
      await press("跳過");
      expect(document.activeElement).toBe(main);
      main.remove();
    });

    it("歡迎視窗的按鈕都是「動作＋去哪」的書面語，點「跳過」就關掉", async () => {
      await renderWithProfile({ tourDone: false, researchConsentGranted: false });
      const names = [...container.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);
      expect(names).toEqual(expect.arrayContaining(["跳過", "← 上一步", "下一步 →"]));
      await press("跳過");
      expect(container.textContent).not.toContain("歡迎來到 TW iSupport");
    });
  });
});
