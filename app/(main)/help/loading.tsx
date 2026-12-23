export default function HelpLoading() {
  return (
    <div
      aria-busy="true"
      style={{ maxWidth: "760px", margin: "2rem auto", padding: "0 1rem" }}
    >
      {/* Page heading */}
      <div role="status" style={{ width: "180px", height: "2rem", background: "var(--color-border)", borderRadius: "8px", marginBottom: "0.5rem" }} />
      <div style={{ width: "300px", height: "1rem", background: "var(--color-border)", borderRadius: "6px", marginBottom: "2rem" }} />

      {/* FAQ items */}
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          style={{
            border: "1px solid var(--color-border)",
            borderRadius: "10px",
            padding: "1rem 1.25rem",
            marginBottom: "0.75rem",
            background: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
          }}
        >
          <div style={{ width: `${50 + (i % 3) * 15}%`, height: "0.9rem", background: "var(--color-border)", borderRadius: "6px" }} />
          <div style={{ width: "20px", height: "20px", background: "var(--color-border)", borderRadius: "4px", flexShrink: 0 }} />
        </div>
      ))}
    </div>
  );
}
