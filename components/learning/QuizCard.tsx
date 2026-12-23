"use client";

import { useState } from "react";
import { renderMarkdownSafe } from "@/lib/sanitize-html";

interface Question {
  id: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionE: string | null;
  correctOption: string;
  explanation: string | null;
  wrongExplanation: string | null;
  position: number | null;
}

interface QuizCardProps {
  questions: Question[];
  lessonId: number;
  isLoggedIn: boolean;
}

const OPTION_KEYS = ["a", "b", "c", "d", "e"] as const;
type OptionKey = (typeof OPTION_KEYS)[number];
const OPTION_LABELS: Record<OptionKey, string> = { a: "A", b: "B", c: "C", d: "D", e: "E" };

function getOptionText(q: Question, key: OptionKey) {
  return { a: q.optionA, b: q.optionB, c: q.optionC, d: q.optionD, e: q.optionE }[key];
}

function parseCorrect(correctOption: string): Set<OptionKey> {
  return new Set(correctOption.split(",").map((s) => s.trim().toLowerCase()) as OptionKey[]);
}

type QuestionState = "idle" | "wrong" | "correct";

export default function QuizCard({ questions, lessonId, isLoggedIn }: QuizCardProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [qState, setQState] = useState<QuestionState>("idle");
  // single-select: OptionKey | null; multi-select: Set<OptionKey>
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [selectedMulti, setSelectedMulti] = useState<Set<OptionKey>>(new Set());
  const [finished, setFinished] = useState(false);

  if (questions.length === 0) return null;

  const q = questions[currentIdx];
  const total = questions.length;
  const options = OPTION_KEYS.filter((k) => !!getOptionText(q, k));
  const correctSet = parseCorrect(q.correctOption);
  const isMulti = correctSet.size > 1;

  function recordResponse(questionId: number, selectedOptions: OptionKey[]) {
    if (!isLoggedIn) return;
    void fetch(`/api/lessons/${lessonId}/quiz-responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, selectedOptions }),
    }).then((response) => {
      if (!response.ok) {
        console.error("Failed to record quiz response", {
          lessonId,
          questionId,
          status: response.status,
        });
      }
    }).catch((error) => {
      console.error("Failed to record quiz response", {
        lessonId,
        questionId,
        error,
      });
    });
  }

  function handleSelectSingle(key: OptionKey) {
    if (qState !== "idle") return;
    setSelected(key);
    setQState(key === q.correctOption.toLowerCase().trim() ? "correct" : "wrong");
    recordResponse(q.id, [key]);
  }

  function handleToggleMulti(key: OptionKey) {
    if (qState !== "idle") return;
    setSelectedMulti((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  function handleConfirmMulti() {
    if (qState !== "idle" || selectedMulti.size === 0) return;
    const allCorrect =
      selectedMulti.size === correctSet.size &&
      [...selectedMulti].every((k) => correctSet.has(k));
    setQState(allCorrect ? "correct" : "wrong");
    recordResponse(q.id, [...selectedMulti]);
  }

  function handleRetry() {
    setSelected(null);
    setSelectedMulti(new Set());
    setQState("idle");
  }

  function handleNext() {
    if (currentIdx + 1 >= total) {
      setFinished(true);
      window.dispatchEvent(new CustomEvent("isupport:quiz-finished"));
    } else {
      setCurrentIdx((i) => i + 1);
      setSelected(null);
      setSelectedMulti(new Set());
      setQState("idle");
    }
  }

  if (finished) {
    return (
      <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🎉</div>
        <h3 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: "0.5rem" }}>
          練習完成！
        </h3>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
          您已答對所有題目，掌握了本篇重點。
        </p>
        {!isLoggedIn && (
          <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "1rem" }}>
            登入後可自動記錄學習進度 ·{" "}
            <a href="/login" style={{ color: "var(--color-primary)" }}>立即登入</a>
          </p>
        )}
      </div>
    );
  }

  const isCorrect = qState === "correct";
  const isWrong = qState === "wrong";

  const feedbackText = isCorrect
    ? q.explanation ?? "答對了！"
    : q.wrongExplanation ?? q.explanation ?? `正確答案是 ${[...correctSet].map((k) => k.toUpperCase()).join("、")}`;

  const renderOption = (key: OptionKey) => {
    const text = getOptionText(q, key);
    const disabled = qState !== "idle";

    if (isMulti) {
      const isChecked = selectedMulti.has(key);
      const isThisCorrect = correctSet.has(key);

      let style: React.CSSProperties = {};
      if (disabled) {
        if (isChecked && isThisCorrect) {
          style = { border: "2px solid rgb(52,211,153)", background: "rgb(209,250,229)", color: "rgb(6,95,70)", opacity: 1, cursor: "default" };
        } else if (isChecked && !isThisCorrect) {
          style = { border: "2px solid rgb(239,68,68)", background: "rgb(254,226,226)", color: "rgb(153,27,27)", opacity: 1, cursor: "default" };
        } else if (!isChecked && isThisCorrect) {
          style = { border: "2px solid rgb(239,68,68)", background: "rgb(254,226,226)", color: "rgb(153,27,27)", opacity: 1, cursor: "default" };
        } else {
          style = { opacity: 0.55, cursor: "default" };
        }
      } else if (isChecked) {
        style = { border: "2px solid var(--color-primary)", background: "var(--color-primary-light, #eff6ff)" };
      }

      return (
        <button
          key={key}
          className="quiz-option"
          onClick={() => handleToggleMulti(key)}
          disabled={disabled}
          style={style}
        >
          <span
            className="opt-key"
            style={
              isChecked && !disabled
                ? { background: "var(--color-primary)", color: "white" }
                : {}
            }
          >
            {isChecked && !disabled ? "✓" : OPTION_LABELS[key]}
          </span>
          <span>{text}</span>
        </button>
      );
    }

    // single-select
    const isSelected = selected === key;
    const isThisCorrect = key === q.correctOption.toLowerCase().trim();
    let style: React.CSSProperties = {};
    if (disabled) {
      if (isSelected && isWrong) {
        style = { border: "2px solid rgb(239,68,68)", background: "rgb(254,226,226)", color: "rgb(153,27,27)", opacity: 1, cursor: "default" };
      } else if (isThisCorrect && isCorrect) {
        style = { border: "2px solid rgb(52,211,153)", background: "rgb(209,250,229)", color: "rgb(6,78,59)", opacity: 1, cursor: "default" };
      } else {
        style = { opacity: 0.55, cursor: "default" };
      }
    }

    return (
      <button key={key} className="quiz-option" onClick={() => handleSelectSingle(key)} disabled={disabled} style={style}>
        <span className="opt-key">{OPTION_LABELS[key]}</span>
        <span>{text}</span>
      </button>
    );
  };

  return (
    <div className="card" style={{ padding: "1.5rem" }}>
      {/* Progress */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
        <div className="quiz-q-label" style={{ marginBottom: 0 }}>第 {currentIdx + 1} 題，共 {total} 題</div>
        <div style={{ display: "flex", gap: "5px" }}>
          {questions.map((_, i) => (
            <span
              key={i}
              style={{
                width: 8, height: 8, borderRadius: "50%",
                background: i < currentIdx ? "var(--color-success)" : i === currentIdx ? "var(--color-primary)" : "var(--color-border)",
                display: "inline-block", transition: "background 0.2s",
              }}
            />
          ))}
        </div>
      </div>

      {/* Question */}
      <div className="quiz-question">{q.questionText}</div>
      {isMulti && (
        <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: "0.75rem", marginTop: "-0.25rem" }}>
          （可複選，請選出所有正確答案後按「確認答案」）
        </p>
      )}

      {/* Options */}
      <div className="quiz-options">
        {options.map((key) => renderOption(key))}
      </div>

      {/* Confirm button for multi-select */}
      {isMulti && qState === "idle" && (
        <button
          onClick={handleConfirmMulti}
          disabled={selectedMulti.size === 0}
          style={{
            marginTop: "0.75rem",
            padding: "0.55rem 1.25rem",
            background: selectedMulti.size === 0 ? "#e2e8f0" : "var(--color-primary)",
            color: selectedMulti.size === 0 ? "#94a3b8" : "white",
            border: "none",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "0.875rem",
            cursor: selectedMulti.size === 0 ? "not-allowed" : "pointer",
            fontFamily: "inherit",
          }}
        >
          確認答案
        </button>
      )}

      {/* Feedback */}
      {qState !== "idle" && (
        <div
          style={{
            display: "block", marginTop: "1rem", padding: "1rem",
            borderRadius: "var(--border-radius-sm, 6px)", fontWeight: 500,
            fontSize: "0.95rem", lineHeight: 1.5, whiteSpace: "pre-line",
            ...(isCorrect
              ? { background: "rgb(209,250,229)", color: "rgb(6,78,59)", border: "1px solid rgb(52,211,153)" }
              : { background: "rgb(255,247,237)", color: "rgb(146,64,14)", border: "1px solid rgb(252,211,77)" }),
          }}
        >
          <span style={{ fontSize: "1.1rem" }}>{isCorrect ? "✅" : "❌"}</span>{" "}
          {/* eslint-disable-next-line react/no-danger -- sanitized by renderMarkdownSafe */}
          <span dangerouslySetInnerHTML={{ __html: renderMarkdownSafe(feedbackText) }} />
        </div>
      )}

      {/* Action buttons */}
      {qState !== "idle" && (
        <div style={{ marginTop: "0.75rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          {isWrong && (
            <button
              onClick={handleRetry}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.4rem",
                padding: "0.55rem 1.1rem", fontSize: "0.875rem", fontWeight: 600,
                color: "var(--color-text-main)", background: "white",
                border: "1px solid var(--color-border)", borderRadius: "8px",
                cursor: "pointer", transition: "0.15s", fontFamily: "inherit",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--color-primary)"; e.currentTarget.style.color = "var(--color-primary)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--color-border)"; e.currentTarget.style.color = "var(--color-text-main)"; }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              再試一次
            </button>
          )}
          {isCorrect && (
            <button
              onClick={handleNext}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.4rem",
                padding: "0.55rem 1.25rem", fontSize: "0.875rem", fontWeight: 700,
                color: "white", background: "var(--color-primary)", border: "none",
                borderRadius: "8px", cursor: "pointer", transition: "0.15s",
                marginLeft: "auto", fontFamily: "inherit",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.85"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              {currentIdx + 1 >= total ? "查看結果" : "下一題"}
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
