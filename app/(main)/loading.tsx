export default function MainLoading() {
  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        border: "3px solid var(--color-border)",
        borderTopColor: "var(--color-primary)",
        animation: "spin 0.8s linear infinite",
      }} />
    </div>
  );
}
