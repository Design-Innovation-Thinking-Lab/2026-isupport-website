// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CompleteLessonBtn from "./CompleteLessonBtn";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const pushMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("CompleteLessonBtn", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    pushMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function clickComplete() {
    const button = container.querySelector("button");
    if (!button) throw new Error("Complete lesson button was not rendered");

    await act(async () => {
      button.click();
      await Promise.resolve();
    });
  }

  it("labels the button 標記為已讀 and shows 已讀 once pressed", async () => {
    act(() => root.render(
      <CompleteLessonBtn lessonId={7} backUrl="/modules" hasQuiz={false} />
    ));

    const button = container.querySelector("button");
    expect(button?.textContent).toContain("標記為已讀");

    await clickComplete();

    expect(button?.textContent).toContain("已讀");
    expect(button?.textContent).not.toContain("標記為已讀");
  });

  it("records a complete event and returns to the care guide list", async () => {
    act(() => root.render(
      <CompleteLessonBtn
        lessonId={7}
        backUrl="/modules"
        hasQuiz={false}
      />
    ));

    await clickComplete();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/lessons/7/progress",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ status: "completed", eventKind: "complete" }),
      })
    );
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/modules");
  });

  it("logs identifying context when the completion request fails", async () => {
    const failure = new Error("network unavailable");
    fetchMock.mockRejectedValueOnce(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => root.render(
      <CompleteLessonBtn
        lessonId={7}
        backUrl="/lessons"
        hasQuiz={false}
      />
    ));

    await clickComplete();

    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to complete lesson",
      expect.objectContaining({ lessonId: 7, error: failure })
    );
    expect(pushMock).toHaveBeenCalledWith("/lessons");
  });
});
