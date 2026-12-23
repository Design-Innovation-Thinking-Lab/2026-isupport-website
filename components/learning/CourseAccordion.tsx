"use client";

import Link from "next/link";
import React, { useState } from "react";

const COLOR_MAP = [
  "hsl(260, 60%, 50%)",
  "hsl(210, 80%, 42%)",
  "hsl(150, 60%, 40%)",
  "hsl(40, 90%, 50%)",
  "hsl(340, 70%, 50%)",
  "hsl(180, 60%, 45%)",
];

const MODULE_ICONS: (string | React.ReactNode)[] = [
  <svg key="brain" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
    <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
    <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
    <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
    <path d="M6.002 5.125A3 3 0 0 0 6.401 6.5" />
    <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
    <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
    <path d="M6 18a4 4 0 0 1-1.967-.516" />
    <path d="M19.967 17.484A4 4 0 0 1 18 18" />
  </svg>,
  <svg key="heart" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>,
  <svg key="sun" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>,
  <svg key="house" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>,
  <svg key="activity" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
  </svg>,
  <svg key="lifebuoy" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="4" />
    <line x1="4.93" x2="7.76" y1="4.93" y2="7.76" />
    <line x1="16.24" x2="19.07" y1="7.76" y2="4.93" />
    <line x1="19.07" x2="16.24" y1="19.07" y2="16.24" />
    <line x1="7.76" x2="4.93" y1="16.24" y2="19.07" />
  </svg>,
];

interface Lesson {
  id: number;
  title: string | null;
  position: number | null;
  durationSeconds: number | null;
  audioUrl: string | null;
  progressStatus?: string | null;
  canListen: boolean;
}

interface Module {
  id: number;
  title: string | null;
  description: string | null;
  lessons: Lesson[];
}

interface CourseAccordionProps {
  modules: Module[];
  isLoggedIn: boolean;
}

export default function CourseAccordion({ modules, isLoggedIn }: CourseAccordionProps) {
  const [openIds, setOpenIds] = useState<Set<number>>(
    new Set(modules.map((m) => m.id))
  );

  if (modules.length === 0) {
    return (
      <div
        style={{
          background: "var(--color-surface)",
          borderRadius: "12px",
          padding: "3rem",
          border: "1px solid var(--color-border)",
          textAlign: "center",
          color: "var(--color-text-muted)",
        }}
      >
        目前尚未有公開的主題。
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {modules.map((mod, moduleIndex) => {
        const color = COLOR_MAP[moduleIndex % COLOR_MAP.length];
        const icon = MODULE_ICONS[moduleIndex % MODULE_ICONS.length];
        const isOpen = openIds.has(mod.id);

        return (
          <div
            key={mod.id}
            style={{
              background: "var(--color-surface)",
              borderRadius: "12px",
              border: "1px solid var(--color-border)",
              overflow: "hidden",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            {/* Accordion header */}
            <button
              onClick={() => setOpenIds((prev) => {
                const next = new Set(prev);
                isOpen ? next.delete(mod.id) : next.add(mod.id);
                return next;
              })}
              style={{
                width: "100%",
                padding: "2rem",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "1.5rem",
                textAlign: "left",
                background: isOpen
                  ? `linear-gradient(135deg, ${color}12 0%, ${color}08 100%)`
                  : `linear-gradient(135deg, ${color}08 0%, ${color}05 100%)`,
                transition: "background 0.2s",
              }}
            >
              {/* Icon */}
              <div
                style={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "14px",
                  background: `${color}20`,
                  color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontSize: "1.75rem",
                }}
              >
                {icon}
              </div>

              {/* Title & description */}
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    marginBottom: "0.5rem",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "23.80px",
                      fontWeight: 700,
                      lineHeight: "35.70px",
                      color: "#29303D",
                      margin: 0,
                    }}
                  >
                    {mod.title}
                  </h3>
                </div>
                <p
                  style={{
                    fontSize: "17px",
                    fontWeight: 500,
                    color: "#5C6370",
                    lineHeight: "27.20px",
                    margin: 0,
                  }}
                >
                  {mod.description}
                </p>
              </div>

              {/* Lesson count & chevron */}
              <div className="accordion-header-right">
                <div className="accordion-progress-text" style={{ color: "#5C6370" }}>
                  {mod.lessons.length} 篇
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ transition: "transform 0.2s", transform: isOpen ? "rotate(0deg)" : "rotate(180deg)" }}
                >
                  <path d="m18 15-6-6-6 6" />
                </svg>
              </div>
            </button>

            {/* Lesson list */}
            {isOpen && (
              <div
                style={{
                  background: "hsl(0, 0%, 98%)",
                  borderTop: "2px solid var(--color-border)",
                }}
              >
                {mod.lessons.length === 0 ? (
                  <p
                    style={{
                      padding: "1rem 3rem",
                      color: "var(--color-text-muted)",
                      fontSize: "0.95rem",
                    }}
                  >
                    即將上線
                  </p>
                ) : (
                  mod.lessons
                    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
                    .map((lesson, index) => (
                      <LessonRow
                        key={lesson.id}
                        lesson={lesson}
                        color={color}
                        isFirst={index === 0}
                      />
                    ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LessonRow({
  lesson,
  color,
  isFirst,
}: {
  lesson: Lesson;
  color: string;
  isFirst: boolean;
}) {
  const isCompleted = lesson.progressStatus === "completed";
  const isInProgress = lesson.progressStatus === "in_progress";
  const mins = Math.ceil((lesson.durationSeconds ?? 0) / 60);

  return (
    <div
      className="lesson-row"
      style={{ borderTop: isFirst ? "none" : "1px solid hsl(0, 0%, 94%)" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "white")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {/* Status icon: read lessons only; unread rows leave the slot empty */}
      <div
        style={{
          flexShrink: 0,
          width: "1.1rem",
          color: "var(--color-success)",
          fontSize: "1.1rem",
        }}
      >
        {isCompleted ? "✓" : ""}
      </div>

      {/* Info */}
      <div className="lesson-row-info">
        <h4
          style={{
            fontSize: "17px",
            fontWeight: 500,
            lineHeight: "25.50px",
            marginBottom: "0.25rem",
            color: "#29303D",
          }}
        >
          {lesson.title}
          {!lesson.canListen && (
            <span
              style={{
                fontSize: "0.8rem",
                color: "#f59e0b",
                marginLeft: "0.5rem",
              }}
            >
              登入後閱讀
            </span>
          )}
        </h4>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            fontSize: "14.45px",
            fontWeight: 400,
            lineHeight: "24.57px",
            color: "#5C6370",
          }}
        >
          <span>{lesson.audioUrl ? `有聲書 · 約 ${mins} 分鐘` : `${mins} 分鐘`}</span>
          {isInProgress && (
            <>
              <span>•</span>
              <span style={{ color, fontWeight: 500, fontSize: "14.45px" }}>未讀完</span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="lesson-row-actions">
        {lesson.canListen ? (
          <>
            <PlayButton lesson={lesson} />
            <Link
              href={`/lessons/${lesson.id}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.5rem 1rem",
                fontSize: "14.45px",
                fontWeight: 500,
                lineHeight: "24.57px",
                color: "#29303D",
                background: "white",
                border: "1px solid var(--color-border)",
                borderRadius: "6px",
                textDecoration: "none",
              }}
            >
              查看文章
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </Link>
          </>
        ) : (
          <Link
            href="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.5rem 1rem",
              fontSize: "14.45px",
              fontWeight: 500,
              lineHeight: "21.67px",
              color: "#5C6370",
              background: "hsl(0,0%,96%)",
              border: "1px solid var(--color-border)",
              borderRadius: "6px",
              textDecoration: "none",
            }}
          >
            登入後閱讀
          </Link>
        )}
      </div>
    </div>
  );
}

function PlayButton({ lesson }: { lesson: Lesson }) {
  function handlePlay() {
    if (!lesson.audioUrl) return;
    const event = new CustomEvent("isupport:play", {
      detail: {
        audioUrl: lesson.audioUrl,
        title: lesson.title,
        lessonId: lesson.id,
      },
    });
    window.dispatchEvent(event);
  }

  return (
    <button
      onClick={handlePlay}
      disabled={!lesson.audioUrl}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.5rem 1rem",
        fontSize: "14.45px",
        fontWeight: 500,
        lineHeight: "21.67px",
        color: "white",
        background: lesson.audioUrl ? "var(--color-primary)" : "hsl(0,0%,80%)",
        border: "none",
        borderRadius: "6px",
        cursor: lesson.audioUrl ? "pointer" : "default",
      }}
    >
      ▶ 播放
    </button>
  );
}
