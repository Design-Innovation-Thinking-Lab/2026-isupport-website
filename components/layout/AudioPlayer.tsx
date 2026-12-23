"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import useAutoSaveProgress from "./useAutoSaveProgress";
import { trackEvent } from "@/lib/analytics/events";

interface Track {
  audioUrl: string;
  title: string;
  lessonId: number;
  resumeAt?: number;
}

type LearningEventKind = "play" | "pause" | "resume" | "complete";

function formatTime(secs: number) {
  if (!isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function AudioPlayer({ isSignedIn = false }: { isSignedIn?: boolean }) {
  const [track, setTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<Track | null>(null);
  const startedTrackIdRef = useRef<number | null>(null);
  // GA4：這次頁面已送過 guide_play 的篇章（每篇只送一次）
  const gaPlayedRef = useRef<Set<number>>(new Set());

  // Keep trackRef in sync so event handlers can read current track without stale closure
  useEffect(() => { trackRef.current = track; }, [track]);

  // Save progress to API
  const saveProgress = useCallback(
    async (position: number, status?: string, eventKind?: LearningEventKind) => {
      if (!track) return;
      const failureMessage = eventKind
        ? "Failed to record learning event"
        : "Failed to save progress";
      const failureContext = {
        lessonId: track.lessonId,
        ...(eventKind ? { eventKind } : {}),
      };
      try {
        const response = await fetch(`/api/lessons/${track.lessonId}/progress`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            position: Math.floor(position),
            ...(status ? { status } : {}),
            ...(eventKind ? { eventKind } : {}),
          }),
        });
        if (!response.ok) {
          console.error(failureMessage, {
            ...failureContext,
            status: response.status,
          });
        }
      } catch (error) {
        console.error(failureMessage, {
          ...failureContext,
          error,
        });
      }
    },
    [track]
  );

  // Listen for play/pause events from any component
  useEffect(() => {
    function handlePlay(e: Event) {
      const detail = (e as CustomEvent<Track>).detail;
      const audio = audioRef.current;
      // Same track already loaded — just resume
      if (audio && audio.src && detail.lessonId === trackRef.current?.lessonId) {
        audio.play().catch(() => {});
        return;
      }
      setTrack(detail);
      setCurrentTime(detail.resumeAt ?? 0);
    }
    function handlePause() {
      audioRef.current?.pause();
    }
    window.addEventListener("isupport:play", handlePlay);
    window.addEventListener("isupport:pause", handlePause);
    return () => {
      window.removeEventListener("isupport:play", handlePlay);
      window.removeEventListener("isupport:pause", handlePause);
    };
  }, []);

  // Load and play when track changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!track || !audio) return;

    audio.src = track.audioUrl;
    audio.load();

    function handleLoaded() {
      if (!audio) return;
      if (track?.resumeAt && track.resumeAt > 0) {
        audio.currentTime = track.resumeAt;
      }
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }

    audio.addEventListener("loadedmetadata", handleLoaded);
    return () => audio.removeEventListener("loadedmetadata", handleLoaded);
  }, [track?.lessonId]); // eslint-disable-line react-hooks/exhaustive-deps

  // MediaSession API for lock screen controls
  useEffect(() => {
    if (!track || !("mediaSession" in navigator)) return;
    const audio = audioRef.current;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title ?? "",
      artist: "TW iSupport 照顧指南",
    });

    navigator.mediaSession.setActionHandler("play", () => audio?.play());
    navigator.mediaSession.setActionHandler("pause", () => audio?.pause());
    navigator.mediaSession.setActionHandler("seekbackward", () => {
      if (audio) audio.currentTime = Math.max(0, audio.currentTime - 10);
    });
    navigator.mediaSession.setActionHandler("seekforward", () => {
      if (audio) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
    });
  }, [track]);

  // Auto-save every 10 seconds while playing
  useAutoSaveProgress({
    isPlaying,
    isSignedIn,
    trackId: track?.lessonId ?? null,
    currentTime,
    onSave: saveProgress,
  });

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(() => {});
    }
  }

  function skip(secs: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + secs));
  }

  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  function selectSpeed(s: number) {
    setSpeed(s);
    setSpeedOpen(false);
    if (audioRef.current) audioRef.current.playbackRate = s;
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const t = parseFloat(e.target.value);
    audio.currentTime = t;
    setCurrentTime(t);
  }

  function handleClose() {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      saveProgress(currentTime);
    }
    startedTrackIdRef.current = null;
    setTrack(null);
    setIsPlaying(false);
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  if (!track) return null;

  return (
    <div
      style={{
        display: "block",
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        background: "white",
        borderTop: "1px solid var(--color-border, #e5e7eb)",
        padding: "0.75rem 1rem",
        boxShadow: "rgba(0, 0, 0, 0.1) 0px -2px 8px",
      }}
    >
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onPlay={(event) => {
          setIsPlaying(true);
          if (track) {
            const eventKind = startedTrackIdRef.current === track.lessonId
              ? "resume"
              : "play";
            startedTrackIdRef.current = track.lessonId;
            if (!gaPlayedRef.current.has(track.lessonId)) {
              gaPlayedRef.current.add(track.lessonId);
              trackEvent("guide_play", { lesson_id: track.lessonId });
            }
            saveProgress(event.currentTarget.currentTime, "in_progress", eventKind);
            window.dispatchEvent(new CustomEvent("isupport:playstate", { detail: { lessonId: track.lessonId, isPlaying: true } }));
          }
        }}
        onPause={(event) => {
          setIsPlaying(false);
          if (track) {
            if (!event.currentTarget.ended) {
              saveProgress(event.currentTarget.currentTime, undefined, "pause");
            }
            window.dispatchEvent(new CustomEvent("isupport:playstate", { detail: { lessonId: track.lessonId, isPlaying: false } }));
          }
        }}
        onEnded={(event) => {
          setIsPlaying(false);
          startedTrackIdRef.current = null;
          saveProgress(event.currentTarget.duration, "completed", "complete");
          if (track) trackEvent("guide_complete", { lesson_id: track.lessonId });
        }}
      />

      <div
        style={{
          maxWidth: "700px",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        {/* Play / Pause */}
        <button
          onClick={togglePlay}
          aria-label={isPlaying ? "暫停" : "播放"}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: "1.5rem",
            padding: 0,
            lineHeight: 1,
            flexShrink: 0,
          }}
        >
          {isPlaying ? "⏸" : "▶"}
        </button>

        {/* Title + progress */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontSize: "0.85rem",
              fontWeight: 500,
              margin: "0 0 0.25rem",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: "var(--color-text-main, #1f2937)",
            }}
          >
            {track.title}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--color-text-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={currentTime}
              onChange={handleSeek}
              aria-label="播放進度"
              style={{
                flex: 1,
                height: "4px",
                cursor: "pointer",
                accentColor: "var(--color-primary, #7c6d5f)",
              }}
            />
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--color-text-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Speed */}
        <div style={{ position: "relative", flexShrink: 0 }}>
          <button
            onClick={() => setSpeedOpen((o) => !o)}
            aria-label="播放速度"
            style={{
              background: speed === 1 ? "none" : "var(--color-primary-light, #eff6ff)",
              border: "1px solid",
              borderColor: speed === 1 ? "var(--color-border)" : "var(--color-primary)",
              borderRadius: "6px",
              cursor: "pointer",
              color: speed === 1 ? "var(--color-text-muted)" : "var(--color-primary)",
              fontSize: "0.78rem",
              fontWeight: 700,
              padding: "0.2rem 0.45rem",
              lineHeight: 1.4,
              fontFamily: "inherit",
              transition: "0.15s",
            }}
          >
            {speed === 1 ? "1x" : `${speed}x`}
          </button>
          {speedOpen && (
            <>
              {/* backdrop */}
              <div
                onClick={() => setSpeedOpen(false)}
                style={{ position: "fixed", inset: 0, zIndex: 998 }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: "calc(100% + 8px)",
                  right: 0,
                  background: "white",
                  border: "1px solid var(--color-border)",
                  borderRadius: "10px",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
                  padding: "0.35rem",
                  zIndex: 999,
                  minWidth: "90px",
                }}
              >
                <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", fontWeight: 600, padding: "0.2rem 0.6rem 0.4rem", borderBottom: "1px solid var(--color-border)", marginBottom: "0.25rem" }}>
                  播放速度
                </div>
                {[...SPEEDS].reverse().map((s) => (
                  <button
                    key={s}
                    onClick={() => selectSpeed(s)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                      padding: "0.45rem 0.6rem",
                      background: "none",
                      border: "none",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontSize: "0.875rem",
                      fontWeight: s === speed ? 700 : 400,
                      color: s === speed ? "var(--color-primary)" : "var(--color-text-main)",
                      fontFamily: "inherit",
                      transition: "background 0.1s",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-primary-light, #eff6ff)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "none"; }}
                  >
                    <span>{s === 1 ? "正常" : `${s}x`}</span>
                    {s === speed && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Close */}
        <button
          onClick={handleClose}
          aria-label="關閉播放器"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--color-text-muted, #9ca3af)",
            fontSize: "1.1rem",
            padding: 0,
            flexShrink: 0,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
