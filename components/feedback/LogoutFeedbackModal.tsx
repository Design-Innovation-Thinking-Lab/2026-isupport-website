"use client";

type Sentiment = "happy" | "unhappy";

type LogoutFeedbackModalProps = {
  open: boolean;
  onResolve: () => void;
};

export default function LogoutFeedbackModal({ open, onResolve }: LogoutFeedbackModalProps) {
  if (!open) return null;

  function submit(sentiment: Sentiment) {
    fetch("/api/logout-feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentiment }),
    }).catch(() => {});
    onResolve();
  }

  return (
    <div
      onClick={onResolve}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 300,
        backgroundColor: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--color-surface)",
          borderRadius: "1.25rem",
          padding: "2rem 1.75rem",
          width: "100%",
          maxWidth: "360px",
          boxShadow: "0 24px 60px rgba(0,0,0,0.2)",
          textAlign: "center",
        }}
      >
        <h2
          style={{
            fontSize: "1.15rem",
            fontWeight: 700,
            color: "var(--color-text-main)",
            marginBottom: "1.5rem",
          }}
        >
          這次使用 TW iSupport 的感覺如何？
        </h2>

        <div style={{ display: "flex", justifyContent: "center", gap: "1.5rem", marginBottom: "1.5rem" }}>
          <button
            onClick={() => submit("happy")}
            aria-label="開心"
            style={{
              background: "none",
              border: "1px solid var(--color-border)",
              borderRadius: "999px",
              width: "4rem",
              height: "4rem",
              fontSize: "2rem",
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            😊
          </button>
          <button
            onClick={() => submit("unhappy")}
            aria-label="不開心"
            style={{
              background: "none",
              border: "1px solid var(--color-border)",
              borderRadius: "999px",
              width: "4rem",
              height: "4rem",
              fontSize: "2rem",
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            😞
          </button>
        </div>

        <button
          onClick={onResolve}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--color-text-muted)",
            fontSize: "0.9rem",
            padding: "0.25rem 0.5rem",
          }}
        >
          略過
        </button>
      </div>
    </div>
  );
}
