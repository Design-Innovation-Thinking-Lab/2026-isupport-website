// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import LessonPlayer from "./LessonPlayer";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("LessonPlayer audiobook panel", () => {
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

  function render(audioUrl: string | null, durationSeconds = 725) {
    act(() =>
      root.render(
        <LessonPlayer
          lessonId={7}
          title="測試篇章"
          audioUrl={audioUrl}
          durationSeconds={durationSeconds}
          resumeAt={0}
        />
      )
    );
  }

  function playButton() {
    return container.querySelector<HTMLButtonElement>("button.lesson-play-btn");
  }

  function emitPlayState(lessonId: number, isPlaying: boolean) {
    act(() => {
      window.dispatchEvent(
        new CustomEvent("isupport:playstate", { detail: { lessonId, isPlaying } })
      );
    });
  }

  it("shows the 有聲書 label, total length and play button before playback", () => {
    render("/audio/7.mp3");

    const panel = container.querySelector(".lesson-audio-panel") as HTMLElement;
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain("有聲書");
    expect(panel.textContent).toContain("12:05");
    const button = playButton();
    expect(button).not.toBeNull();
    expect(panel.contains(button)).toBe(true);
    expect(button?.textContent).toContain("開始播放");
    expect(container.textContent).not.toContain("播放中，可在畫面下方的播放列調整進度與速度");
  });

  it("shows a pause button and the playing note when the global player reports this lesson playing", () => {
    render("/audio/7.mp3");

    emitPlayState(7, true);

    expect(playButton()?.textContent).toContain("暫停");
    expect(container.textContent).toContain("播放中，可在畫面下方的播放列調整進度與速度");
  });

  it("ignores play state events for other lessons", () => {
    render("/audio/7.mp3");

    emitPlayState(8, true);

    expect(playButton()?.textContent).toContain("開始播放");
    expect(container.textContent).not.toContain("播放中，可在畫面下方的播放列調整進度與速度");
  });

  it("shows 音頻即將上線 and no panel when the lesson has no audio file", () => {
    render(null);

    expect(container.textContent).toContain("音頻即將上線");
    expect(container.querySelector(".lesson-audio-panel")).toBeNull();
    expect(playButton()).toBeNull();
  });
});
