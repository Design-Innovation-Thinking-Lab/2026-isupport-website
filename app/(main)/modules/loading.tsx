export default function ModulesLoading() {
  return (
    <div
      aria-busy="true"
      style={{ maxWidth: "960px", margin: "2rem auto", padding: "0 1rem" }}
    >
      {/* Page heading skeleton */}
      <div role="status" style={{ width: "200px", height: "2rem", background: "var(--color-border)", borderRadius: "8px", marginBottom: "0.5rem" }} />
      <div style={{ width: "320px", height: "1rem", background: "var(--color-border)", borderRadius: "6px", marginBottom: "2rem" }} />

      {/* Module cards grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.5rem" }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            style={{
              border: "1px solid var(--color-border)",
              borderRadius: "14px",
              padding: "1.5rem",
              background: "white",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              minHeight: "180px",
            }}
          >
            <div style={{ width: "60%", height: "1.1rem", background: "var(--color-border)", borderRadius: "6px" }} />
            <div style={{ width: "90%", height: "0.85rem", background: "var(--color-border)", borderRadius: "6px" }} />
            <div style={{ width: "75%", height: "0.85rem", background: "var(--color-border)", borderRadius: "6px" }} />
            <div style={{ marginTop: "auto", width: "40%", height: "0.85rem", background: "var(--color-border)", borderRadius: "6px" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
