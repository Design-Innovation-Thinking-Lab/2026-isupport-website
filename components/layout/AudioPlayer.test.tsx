// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AudioPlayer from "./AudioPlayer";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("AudioPlayer learning events", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn(async (
    _input: RequestInfo | URL,
    _init?: RequestInit
  ) => {
    void _input;
    void _init;
    return new Response(null, { status: 200 });
  });

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement
    ) {
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
      this: HTMLMediaElement
    ) {
      this.dispatchEvent(new Event("pause"));
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function flush() {
    await act(async () => {
      await Promise.resolve();
    });
  }

  it("sends play, pause, resume, and complete from real media events", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => root.render(<AudioPlayer isSignedIn />));
    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/lesson.mp3",
          title: "Lesson",
          lessonId: 7,
          resumeAt: 0,
        },
      }));
    });

    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Audio element was not rendered");
    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      writable: true,
      value: 0,
    });
    Object.defineProperty(audio, "duration", {
      configurable: true,
      value: 90,
    });

    act(() => audio.dispatchEvent(new Event("loadedmetadata")));
    await flush();

    act(() => {
      audio.currentTime = 12;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    act(() => window.dispatchEvent(new CustomEvent("isupport:pause")));
    await flush();

    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/lesson.mp3",
          title: "Lesson",
          lessonId: 7,
          resumeAt: 0,
        },
      }));
    });
    await flush();

    act(() => audio.dispatchEvent(new Event("durationchange")));
    act(() => audio.dispatchEvent(new Event("ended")));
    await flush();

    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body))))
      .toEqual([
        { position: 0, status: "in_progress", eventKind: "play" },
        { position: 12, eventKind: "pause" },
        { position: 12, status: "in_progress", eventKind: "resume" },
        { position: 90, status: "completed", eventKind: "complete" },
      ]);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("sends progress for a signed-out visitor so the server decides authorization", async () => {
    act(() => root.render(<AudioPlayer isSignedIn={false} />));
    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/free-lesson.mp3",
          title: "Free lesson",
          lessonId: 1,
          resumeAt: 0,
        },
      }));
    });

    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Audio element was not rendered");
    act(() => audio.dispatchEvent(new Event("loadedmetadata")));
    await flush();

    expect(container.querySelector('button[aria-label="暫停"]')).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/lessons/1/progress",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({
          position: 0,
          status: "in_progress",
          eventKind: "play",
        }),
      })
    );
  });

  it("keeps playing and reports a failed event request", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => root.render(<AudioPlayer isSignedIn />));
    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/lesson.mp3",
          title: "Lesson",
          lessonId: 7,
          resumeAt: 0,
        },
      }));
    });

    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Audio element was not rendered");
    act(() => audio.dispatchEvent(new Event("loadedmetadata")));
    await flush();

    expect(container.querySelector('button[aria-label="暫停"]')).not.toBeNull();
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to record learning event",
      expect.objectContaining({ lessonId: 7, eventKind: "play", status: 500 })
    );
    errorSpy.mockRestore();
  });

  it("reports an unauthorized auto-save without interrupting playback", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    act(() => root.render(<AudioPlayer isSignedIn />));
    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/lesson.mp3",
          title: "Lesson",
          lessonId: 7,
          resumeAt: 0,
        },
      }));
    });

    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Audio element was not rendered");
    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      writable: true,
      value: 0,
    });

    act(() => audio.dispatchEvent(new Event("loadedmetadata")));
    await flush();
    act(() => {
      audio.currentTime = 12;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/lessons/7/progress",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ position: 12 }),
      })
    );
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to save progress",
      expect.objectContaining({ lessonId: 7, status: 401 })
    );
    expect(container.querySelector('button[aria-label="暫停"]')).not.toBeNull();
    expect(container.textContent).not.toContain("401");
  });

  it("reports an auto-save network failure without interrupting playback", async () => {
    vi.useFakeTimers();
    const networkError = new TypeError("network unavailable");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockRejectedValueOnce(networkError);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    act(() => root.render(<AudioPlayer isSignedIn />));
    act(() => {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: {
          audioUrl: "https://example.com/lesson.mp3",
          title: "Lesson",
          lessonId: 7,
          resumeAt: 0,
        },
      }));
    });

    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Audio element was not rendered");
    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      writable: true,
      value: 0,
    });

    act(() => audio.dispatchEvent(new Event("loadedmetadata")));
    await flush();
    act(() => {
      audio.currentTime = 12;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });

    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to save progress",
      expect.objectContaining({ lessonId: 7, error: networkError })
    );
    expect(container.querySelector('button[aria-label="暫停"]')).not.toBeNull();
    expect(container.textContent).not.toContain(networkError.message);
  });
});
