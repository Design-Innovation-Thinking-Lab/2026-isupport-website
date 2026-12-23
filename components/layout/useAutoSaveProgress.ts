import { useEffect, useRef } from "react";

const SAVE_INTERVAL_MS = 10000;
const MIN_POSITION_DELTA_SECONDS = 5;

interface AutoSaveProgressOptions {
  isPlaying: boolean;
  /** Anonymous visitors can play the free lessons, but the API rejects their saves. */
  isSignedIn: boolean;
  trackId: number | null;
  currentTime: number;
  onSave: (position: number) => void;
}

/**
 * Periodically reports playback position while a signed-in listener is playing.
 */
export default function useAutoSaveProgress({
  isPlaying,
  isSignedIn,
  trackId,
  currentTime,
  onSave,
}: AutoSaveProgressOptions) {
  const lastSavedRef = useRef(0);

  // currentTime changes several times a second while playing. Keeping it in a ref
  // lets the interval below read the latest position without being torn down and
  // recreated on every update — which would stop it ever reaching SAVE_INTERVAL_MS.
  const currentTimeRef = useRef(currentTime);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    if (!isPlaying || !isSignedIn || trackId == null) return;
    const timer = setInterval(() => {
      const position = currentTimeRef.current;
      if (Math.abs(position - lastSavedRef.current) >= MIN_POSITION_DELTA_SECONDS) {
        lastSavedRef.current = position;
        onSave(position);
      }
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPlaying, isSignedIn, trackId, onSave]);
}
