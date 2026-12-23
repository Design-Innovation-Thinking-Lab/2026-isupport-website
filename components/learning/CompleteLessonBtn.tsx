"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics/events";

interface CompleteLessonBtnProps {
  lessonId: number;
  backUrl: string;
  hasQuiz: boolean;
}

export default function CompleteLessonBtn({ lessonId, backUrl, hasQuiz }: CompleteLessonBtnProps) {
  const [visible, setVisible] = useState(!hasQuiz);
  const [done, setDone] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!hasQuiz) return;
    function onQuizFinished() { setVisible(true); }
    window.addEventListener("isupport:quiz-finished", onQuizFinished);
    return () => window.removeEventListener("isupport:quiz-finished", onQuizFinished);
  }, [hasQuiz]);

  if (!visible) return null;

  async function handleComplete() {
    try {
      const response = await fetch(`/api/lessons/${lessonId}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed", eventKind: "complete" }),
      });
      if (response.ok) trackEvent("guide_complete", { lesson_id: lessonId });
      if (!response.ok) {
        console.error("Failed to complete lesson", {
          lessonId,
          status: response.status,
        });
      }
    } catch (error) {
      console.error("Failed to complete lesson", { lessonId, error });
    }
    setDone(true);
    router.push(backUrl);
  }

  return (
    <button
      onClick={handleComplete}
      disabled={done}
      style={{
        flex: 2,
        minWidth: "200px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.5rem",
        padding: "0.875rem 1.5rem",
        fontSize: "0.95rem",
        fontWeight: 700,
        color: "white",
        background: done ? "hsl(150, 40%, 55%)" : "hsl(150, 55%, 38%)",
        border: "none",
        borderRadius: "10px",
        cursor: done ? "default" : "pointer",
        transition: "0.2s",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      }}
    >
      ✓ {done ? "已讀" : "標記為已讀"}
    </button>
  );
}
