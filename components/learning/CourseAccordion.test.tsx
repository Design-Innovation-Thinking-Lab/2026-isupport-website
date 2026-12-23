// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import CourseAccordion from "./CourseAccordion";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

type Status = "completed" | "in_progress" | null;

function lesson(id: number, status: Status, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `篇章${id}`,
    position: id,
    durationSeconds: 600,
    audioUrl: `/audio/${id}.mp3`,
    progressStatus: status,
    canListen: true,
    ...overrides,
  };
}

function moduleOf(id: number, title: string, statuses: Status[]) {
  return {
    id,
    title,
    description: `${title}說明`,
    lessons: statuses.map((s, i) => lesson(id * 10 + i + 1, s)),
  };
}

describe("CourseAccordion", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(modules: ReturnType<typeof moduleOf>[], isLoggedIn = true) {
    act(() => root.render(<CourseAccordion modules={modules} isLoggedIn={isLoggedIn} />));
  }

  function headerButton(index: number) {
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).filter(
      (b) => b.querySelector("h3")
    );
    return buttons[index];
  }

  it("shows only the lesson count as 「N 篇」 in the module header", () => {
    render([moduleOf(1, "了解失智症", ["completed", "completed", null, null, null])]);

    const header = headerButton(0);
    expect(header.textContent).toContain("5 篇");
    expect(header.textContent).not.toContain("2 / 5");
    expect(header.textContent).not.toMatch(/\d+\s*\/\s*\d+/);
    expect(header.textContent).not.toContain("完成");
  });

  it("renders a fully read module the same as an unread module", () => {
    render([moduleOf(1, "同一主題", ["completed", "completed"])]);
    const readHeader = headerButton(0);
    const readHtml = readHeader.outerHTML;

    act(() => root.unmount());
    root = createRoot(container);
    render([moduleOf(1, "同一主題", [null, null])]);
    const unreadHtml = headerButton(0).outerHTML;

    // identical markup: same background, no dimmed title or icon, no check mark
    expect(readHtml).toBe(unreadHtml);
    expect(readHeader.textContent).not.toContain("✓");
    expect(readHtml).not.toContain("opacity");
  });

  it("does not show M-N sequence numbering in lesson rows", () => {
    render([moduleOf(1, "主題一", [null, null]), moduleOf(2, "主題二", [null])]);

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d+\s*-\s*\d+/);
    expect(text).not.toContain("課");
    const rows = container.querySelectorAll(".lesson-row");
    expect(rows.length).toBe(3);
    for (const row of Array.from(rows)) {
      expect(row.textContent).toContain("10 分鐘");
    }
  });

  it("shows no status symbol for an unread lesson", () => {
    render([moduleOf(1, "主題一", [null])]);

    const row = container.querySelector(".lesson-row") as HTMLElement;
    expect(row.textContent).not.toContain("✓");
    expect(row.textContent).not.toContain("○");
    expect(row.textContent).not.toContain("未讀完");
  });

  it("shows ✓ for a read lesson", () => {
    render([moduleOf(1, "主題一", ["completed"])]);

    const row = container.querySelector(".lesson-row") as HTMLElement;
    expect(row.textContent).toContain("✓");
    expect(row.textContent).not.toContain("未讀完");
  });

  it("shows 「未讀完」 without a percentage for a partly read lesson", () => {
    render([moduleOf(1, "主題一", ["in_progress"])]);

    const row = container.querySelector(".lesson-row") as HTMLElement;
    expect(row.textContent).toContain("未讀完");
    expect(row.textContent).not.toContain("%");
    expect(row.textContent).not.toContain("進行中");
  });

  it("labels gated lessons 「登入後閱讀」 and keeps audio rows marked as audiobooks", () => {
    render(
      [
        {
          id: 1,
          title: "主題一",
          description: "說明",
          lessons: [lesson(11, null), lesson(12, null, { canListen: false })],
        },
      ],
      false
    );

    const rows = Array.from(container.querySelectorAll(".lesson-row"));
    expect(rows[0].textContent).toContain("有聲書 · 約 10 分鐘");
    expect(rows[1].textContent).toContain("登入後閱讀");
    expect(container.textContent).not.toContain("登入後收聽");
    expect(container.textContent).not.toContain("🔒");
  });
});
