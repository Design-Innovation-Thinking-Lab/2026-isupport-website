"use client";

import { useState, useEffect } from "react";

interface LessonPlayerProps {
  lessonId: number;
  title: string;
  audioUrl: string | null;
  durationSeconds: number;
  resumeAt: number;
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

type FontSize = "md" | "lg" | "xl";

export default function LessonPlayer({
  lessonId,
  title,
  audioUrl,
  durationSeconds,
  resumeAt,
}: LessonPlayerProps) {
  const [fontSize, setFontSize] = useState<FontSize>("md");
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    function handleState(e: Event) {
      const { lessonId: id, isPlaying: playing } = (e as CustomEvent).detail;
      if (id === lessonId) setIsPlaying(playing);
    }
    window.addEventListener("isupport:playstate", handleState);
    return () => window.removeEventListener("isupport:playstate", handleState);
  }, [lessonId]);

  function handlePlayToggle() {
    if (!audioUrl) return;
    if (isPlaying) {
      window.dispatchEvent(new CustomEvent("isupport:pause"));
    } else {
      window.dispatchEvent(new CustomEvent("isupport:play", {
        detail: { audioUrl, title, lessonId, resumeAt },
      }));
    }
  }

  function applySize(s: FontSize) {
    setFontSize(s);
    document.body.setAttribute("data-size", s);
  }

  return (
    <div>
      {/* Audiobook panel: visible before playback so the audio is not mistaken for a video */}
      {audioUrl ? (
        <div
          className="lesson-audio-panel"
          style={{
            marginTop: "1.5rem",
            padding: "1rem 1.25rem",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem 1.25rem",
            background: "var(--color-primary-light)",
            border: "1px solid var(--color-border)",
            borderRadius: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "var(--color-primary)" }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
            </svg>
            <div>
              <div style={{ fontSize: "1rem", fontWeight: 700 }}>有聲書</div>
              {durationSeconds > 0 && (
                <div style={{ fontSize: "0.9rem", color: "var(--color-text-muted)" }}>
                  {formatTime(durationSeconds)}
                </div>
              )}
            </div>
          </div>

          <button
            className="lesson-play-btn"
            onClick={handlePlayToggle}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.75rem 1.5rem",
              fontSize: "1rem",
              fontWeight: 600,
              color: "white",
              background: "var(--color-primary)",
              border: "none",
              borderRadius: "999px",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}
          >
            {isPlaying ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
            )}
            {isPlaying ? "暫停" : "開始播放"}
          </button>

          {isPlaying && (
            <p style={{ flexBasis: "100%", margin: 0, fontSize: "0.9rem", color: "var(--color-text-muted)" }}>
              播放中，可在畫面下方的播放列調整進度與速度
            </p>
          )}
        </div>
      ) : (
        <div style={{ fontSize: "0.95rem", color: "var(--color-text-muted)", padding: "0.5rem 0", marginTop: "1.5rem" }}>
          音頻即將上線
        </div>
      )}

      {/* Font size toggle */}
      <div className="lesson-size-row" style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "1rem" }}>
        <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: 500, flexShrink: 0 }}>
          字體大小
        </span>
        <div className="size-toggle" role="radiogroup" aria-label="字體大小">
          {(["md", "lg", "xl"] as FontSize[]).map((s, i) => (
            <button
              key={s}
              onClick={() => applySize(s)}
              className={fontSize === s ? "active" : ""}
              role="radio"
              aria-checked={fontSize === s}
            >
              {["標準", "大", "特大"][i]}
            </button>
          ))}
        </div>
      </div>

      {/* Resume banner */}
      {resumeAt > 0 && (
        <div
          style={{
            display: "block",
            padding: "0.75rem",
            borderRadius: "6px",
            marginTop: "1rem",
            fontSize: "0.9rem",
            background: "rgb(224, 242, 254)",
            color: "rgb(3, 105, 161)",
          }}
        >
          ▶️ 從上次中斷點（{formatTime(resumeAt)}）繼續播放
        </div>
      )}
    </div>
  );
}
