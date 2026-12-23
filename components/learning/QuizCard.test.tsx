// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuizCard from "./QuizCard";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const questions = [
  {
    id: 101,
    questionText: "第一題",
    optionA: "答案 A",
    optionB: "答案 B",
    optionC: "答案 C",
    optionD: "答案 D",
    optionE: null,
    correctOption: "a",
    explanation: "答對說明",
    wrongExplanation: "答錯說明",
    position: 1,
  },
  {
    id: 102,
    questionText: "第二題",
    optionA: "第二題答案 A",
    optionB: "第二題答案 B",
    optionC: "第二題答案 C",
    optionD: "第二題答案 D",
    optionE: null,
    correctOption: "b",
    explanation: "第二題答對說明",
    wrongExplanation: "第二題答錯說明",
    position: 2,
  },
];

describe("QuizCard response recording", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn(async () => new Response(null, { status: 201 }));

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function button(label: string) {
    const match = [...container.querySelectorAll("button")].find((candidate) =>
      candidate.textContent?.includes(label)
    );
    if (!match) throw new Error(`Button not found: ${label}`);
    return match;
  }

  async function click(label: string) {
    await act(async () => {
      button(label).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
  }

  it("submits an answer for a signed-in learner without delaying feedback", async () => {
    act(() => {
      root.render(
        <QuizCard questions={[questions[0]]} lessonId={7} isLoggedIn />
      );
    });

    await click("答案 B");

    expect(container.textContent).toContain("答錯說明");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/lessons/7/quiz-responses",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: 101, selectedOptions: ["b"] }),
      })
    );
  });

  it("does not issue a response request for a signed-out visitor", async () => {
    act(() => {
      root.render(
        <QuizCard questions={[questions[0]]} lessonId={7} isLoggedIn={false} />
      );
    });

    await click("答案 A");
    await click("查看結果");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain("練習完成");
    expect(container.textContent).toContain("登入後可自動記錄學習進度");
  });

  it("keeps the existing feedback, retry, and question navigation behavior", async () => {
    act(() => {
      root.render(
        <QuizCard questions={questions} lessonId={7} isLoggedIn={false} />
      );
    });

    await click("答案 B");
    expect(container.textContent).toContain("答錯說明");
    await click("再試一次");
    expect(container.textContent).not.toContain("答錯說明");

    await click("答案 A");
    expect(container.textContent).toContain("答對說明");
    await click("下一題");
    expect(container.textContent).toContain("第二題");
  });

  it("keeps the quiz usable and reports a failed response request", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => {
      root.render(
        <QuizCard questions={[questions[0]]} lessonId={7} isLoggedIn />
      );
    });

    await click("答案 A");
    await click("查看結果");

    expect(container.textContent).toContain("練習完成");
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to record quiz response",
      expect.objectContaining({ lessonId: 7, questionId: 101 })
    );
    errorSpy.mockRestore();
  });

  it("strips event handlers from explanation HTML before showing feedback", async () => {
    act(() => {
      root.render(
        <QuizCard
          questions={[{ ...questions[0], explanation: "<img src=x onerror=alert(1)>" }]}
          lessonId={7}
          isLoggedIn={false}
        />
      );
    });

    await click("答案 A");

    expect(container.querySelector("[onerror]")).toBeNull();
    expect(container.innerHTML).not.toContain("onerror");
  });
});
