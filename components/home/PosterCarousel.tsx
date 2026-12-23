"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

const POSTERS = [1, 2, 3, 4, 5, 6];
const PER_PAGE = 3;
const LAST_PAGE = Math.ceil(POSTERS.length / PER_PAGE) - 1;

// 海報檔都是裁掉陰影與留白的 794×1123（探索期原型 docs/prototypes/care-ux/img/poster），陰影統一由 CSS 給。
const CONTENT = { w: 794, h: 1123 };

function PosterImage({ n, sizes, priority = false }: { n: number; sizes: string; priority?: boolean }) {
  return (
    <div style={{ aspectRatio: `${CONTENT.w} / ${CONTENT.h}`, overflow: "hidden", width: "100%" }}>
      <Image
        src={`/images/poster/p${n}.jpg`}
        alt={`推廣海報 ${n}`}
        width={CONTENT.w}
        height={CONTENT.h}
        sizes={sizes}
        priority={priority}
        style={{ width: "100%", height: "auto", display: "block" }}
      />
    </div>
  );
}

const navBtn = (disabled: boolean): React.CSSProperties => ({
  width: "2.75rem",
  height: "2.75rem",
  borderRadius: "50%",
  border: "1px solid var(--color-border)",
  background: disabled ? "var(--color-background)" : "white",
  color: disabled ? "var(--color-text-muted)" : "var(--color-text-main)",
  fontSize: "1.2rem",
  cursor: disabled ? "not-allowed" : "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "0.15s",
});

export default function PosterCarousel() {
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  const visible = POSTERS.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  const close = useCallback(() => {
    setOpen(null);
    lastTrigger.current?.focus();
  }, []);
  const step = useCallback((d: number) => {
    setOpen((cur) => {
      if (cur === null) return cur;
      const i = POSTERS.indexOf(cur) + d;
      return POSTERS[(i + POSTERS.length) % POSTERS.length];
    });
  }, []);

  useEffect(() => {
    if (open === null) return;
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close, step]);

  return (
    <div>
      <div className="poster-grid">
        {visible.map((n) => (
          <button
            key={n}
            type="button"
            className="poster-card"
            aria-label={`放大推廣海報 ${n}`}
            onClick={(e) => {
              lastTrigger.current = e.currentTarget;
              setOpen(n);
            }}
          >
            <PosterImage n={n} sizes="(max-width: 640px) 100vw, 33vw" />
          </button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "1rem", marginTop: "1.25rem" }}>
        <button onClick={() => setPage((p) => p - 1)} disabled={page === 0} aria-label="上一頁" style={navBtn(page === 0)}>
          ‹
        </button>
        <span style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
          {page + 1} / {LAST_PAGE + 1}
        </span>
        <button onClick={() => setPage((p) => p + 1)} disabled={page === LAST_PAGE} aria-label="下一頁" style={navBtn(page === LAST_PAGE)}>
          ›
        </button>
      </div>

      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label={`推廣海報 ${open}`} className="poster-lightbox" onClick={close}>
          <div className="poster-lightbox-frame" onClick={(e) => e.stopPropagation()}>
            <PosterImage n={open} sizes="90vw" priority />
          </div>
          <button ref={closeBtn} type="button" className="poster-lightbox-close" onClick={close} aria-label="關閉">
            關閉 ×
          </button>
          <button
            type="button"
            className="poster-lightbox-nav poster-lightbox-prev"
            onClick={(e) => { e.stopPropagation(); step(-1); }}
            aria-label="上一張"
          >
            ‹
          </button>
          <button
            type="button"
            className="poster-lightbox-nav poster-lightbox-next"
            onClick={(e) => { e.stopPropagation(); step(1); }}
            aria-label="下一張"
          >
            ›
          </button>
          <p className="poster-lightbox-count">
            {POSTERS.indexOf(open) + 1} / {POSTERS.length}
          </p>
        </div>
      )}
    </div>
  );
}
