export default function LessonLoading() {
  return (
    <div
      aria-busy="true"
      style={{ maxWidth: "760px", margin: "2rem auto", padding: "0 1rem" }}
    >
      {/* Breadcrumb */}
      <div role="status" style={{ width: "220px", height: "0.85rem", background: "var(--color-border)", borderRadius: "4px", marginBottom: "1.5rem" }} />

      {/* Audio player area */}
      <div
        style={{
          border: "1px solid var(--color-border)",
          borderRadius: "14px",
          padding: "2rem",
          background: "white",
          marginBottom: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
          minHeight: "200px",
        }}
      >
        <div style={{ width: "60%", height: "1.3rem", background: "var(--color-border)", borderRadius: "8px" }} />
        <div style={{ width: "100%", height: "6px", background: "var(--color-border)", borderRadius: "999px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--color-border)" }} />
          <div style={{ flex: 1, height: "0.85rem", background: "var(--color-border)", borderRadius: "6px" }} />
        </div>
      </div>

      {/* Transcript / content */}
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} style={{ width: `${70 + (i % 3) * 10}%`, height: "0.85rem", background: "var(--color-border)", borderRadius: "6px", marginBottom: "0.6rem" }} />
      ))}
    </div>
  );
}
