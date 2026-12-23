"use client";

import { useRouter, usePathname } from "next/navigation";

interface Props {
  categories: string[];
  selected: string | null;
}

export default function ResourceFilter({ categories, selected }: Props) {
  const router = useRouter();
  const pathname = usePathname();

  const setCategory = (cat: string | null) => {
    const params = cat ? `?category=${encodeURIComponent(cat)}` : "";
    router.push(pathname + params);
  };

  return (
    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
      <button
        onClick={() => setCategory(null)}
        style={{
          padding: "0.35rem 0.9rem",
          borderRadius: "999px",
          border: "1px solid var(--color-border)",
          background: selected === null ? "var(--color-primary)" : "white",
          color: selected === null ? "white" : "var(--color-text-muted)",
          fontSize: "0.85rem",
          cursor: "pointer",
          fontWeight: selected === null ? 600 : 400,
        }}
      >
        全部
      </button>
      {categories.map((cat) => (
        <button
          key={cat}
          onClick={() => setCategory(cat)}
          style={{
            padding: "0.35rem 0.9rem",
            borderRadius: "999px",
            border: "1px solid var(--color-border)",
            background: selected === cat ? "var(--color-primary)" : "white",
            color: selected === cat ? "white" : "var(--color-text-muted)",
            fontSize: "0.85rem",
            cursor: "pointer",
            fontWeight: selected === cat ? 600 : 400,
          }}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}
