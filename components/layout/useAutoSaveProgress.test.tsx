// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import useAutoSaveProgress from "./useAutoSaveProgress";

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

function Harness({
  currentTime,
  onSave,
  isSignedIn = true,
}: {
  currentTime: number;
  onSave: (position: number) => void;
  isSignedIn?: boolean;
}) {
  useAutoSaveProgress({ isPlaying: true, isSignedIn, trackId: 59, currentTime, onSave });
  return null;
}

describe("useAutoSaveProgress", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  // Fails if the autosave effect re-subscribes on every currentTime change:
  // the 10s interval is cleared and recreated ~4x/second and never fires.
  test("saves while playing, even though currentTime updates several times a second", () => {
    const onSave = vi.fn();

    act(() => {
      root.render(<Harness currentTime={0} onSave={onSave} />);
    });

    // 12 seconds of playback; HTMLMediaElement fires timeupdate about every 250ms,
    // and each one re-renders the player with a new currentTime.
    for (let tick = 1; tick <= 48; tick++) {
      act(() => {
        vi.advanceTimersByTime(250);
        root.render(<Harness currentTime={tick * 0.25} onSave={onSave} />);
      });
    }

    expect(onSave).toHaveBeenCalled();
  });

  // Fails if the guard on isSignedIn is removed: anonymous visitors may play the
  // free lessons, and the API rejects their saves with 401, so scheduling them is waste.
  test("does not save while the visitor is signed out", () => {
    const onSave = vi.fn();

    act(() => {
      root.render(<Harness currentTime={0} onSave={onSave} isSignedIn={false} />);
    });
    for (let tick = 1; tick <= 48; tick++) {
      act(() => {
        vi.advanceTimersByTime(250);
        root.render(
          <Harness currentTime={tick * 0.25} onSave={onSave} isSignedIn={false} />
        );
      });
    }

    expect(onSave).not.toHaveBeenCalled();
  });

  test("does not save while paused", () => {
    const onSave = vi.fn();

    function PausedHarness({ currentTime }: { currentTime: number }) {
      useAutoSaveProgress({
        isPlaying: false,
        isSignedIn: true,
        trackId: 59,
        currentTime,
        onSave,
      });
      return null;
    }

    act(() => {
      root.render(<PausedHarness currentTime={0} />);
    });
    act(() => {
      vi.advanceTimersByTime(30000);
    });

    expect(onSave).not.toHaveBeenCalled();
  });

  test("does not save again when playback position has barely moved", () => {
    const onSave = vi.fn();

    act(() => {
      root.render(<Harness currentTime={100} onSave={onSave} />);
    });
    // Position stays put (e.g. paused at the OS level) across two full intervals.
    act(() => {
      vi.advanceTimersByTime(25000);
    });

    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
