/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 把交給 driver.js 的導覽步驟攔下來看，不開真的聚光燈
type DriverStep = { element?: string; popover: { title: string; description: string } };
const driven = vi.hoisted(() => ({ steps: [] as DriverStep[] }));
vi.mock("driver.js", () => ({
  driver: (config: { steps: DriverStep[] }) => {
    driven.steps = config.steps;
    return { drive: () => {}, destroy: () => {} };
  },
}));

const { default: TourOverlay } = await import("./TourOverlay");

describe("會員逐頁導覽：提到 LINE 小幫手的步驟", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    driven.steps = [];
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function stepsFor(type: "visitor" | "member", pathname: string) {
    await act(async () => {
      // 導覽只在掛上時啟動一次，換 key 才會重新掛上、重新取步驟
      root.render(<TourOverlay key={`${type}:${pathname}`} type={type} pathname={pathname} onClose={() => {}} />);
      await Promise.resolve();
      await Promise.resolve();
    });
    return driven.steps.map((s) => s.popover);
  }

  // spectra-scenario: line-helper-access / Tour text names the member page and AI replies / tour wording after the change
  it("會員在首頁的導覽，「常見問題」步驟寫明在會員資料頁加入 LINE 小幫手、由 AI 回覆", async () => {
    const step = (await stepsFor("member", "/")).find((p) => p.title === "常見問題" && p.description.includes("LINE 小幫手"));
    expect(step?.description).toBe("有任何疑問？查看常見問題；也可以在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。");
  });

  // spectra-scenario: line-helper-access / Tour text names the member page and AI replies / tour wording after the change
  it("會員在照顧資源頁的導覽，「還有問題？」步驟寫明在會員資料頁加入 LINE 小幫手、由 AI 回覆", async () => {
    const step = (await stepsFor("member", "/resources")).find((p) => p.title === "還有問題？");
    expect(step?.description).toBe("前往「常見問題」，或在會員資料頁加入 LINE 小幫手，由 AI 回覆照顧問題。");
  });

  // spectra-scenario: line-helper-access / Tour text names the member page and AI replies
  it("各頁、訪客與會員的導覽步驟都不再說「聯繫我們」，凡提到 LINE 小幫手的都寫明 AI 回覆", async () => {
    for (const type of ["visitor", "member"] as const) {
      for (const pathname of ["/", "/resources", "/modules", "/help"]) {
        for (const p of await stepsFor(type, pathname)) {
          expect(p.description, `${type} ${pathname} ${p.title}`).not.toContain("聯繫我們");
          if (p.description.includes("LINE")) expect(p.description, `${type} ${pathname} ${p.title}`).toContain("AI");
        }
      }
    }
  });
});
