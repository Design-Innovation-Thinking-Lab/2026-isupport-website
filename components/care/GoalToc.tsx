"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { PROGRESS_BAR_H, type TocItem } from "./goal-ui";

/** 把 k 裡 *…* 包住的數字加粗放大（原型的 <em>）。 */
function Key({ text }: { text: string }) {
  return (
    <>
      {text.split("*").map((part, i) =>
        i % 2 === 1 ? (
          <em key={i}>{part}</em>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** 目標頁的錨點如果是收起的展開區（details），跳過去時一併打開。 */
function openTarget(id: string) {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) el.open = true;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 本頁目錄＋頂部進度條。ordered 為 true（外籍看護頁的申請順序）時用原型 D 版：1→4 數字圓圈串虛線、每步一句重點，「另外」兩條細框列；
 * 預設是並列選項（其他 7 頁）：不編號、不連線，全部排成細框列（標題加向下箭頭，2 或 3 欄，手機 1 欄），數字與連線只留給真的有先後的內容。
 * 進度條在捲過目錄後出現，接在導覽列下面：標目前所在區（aria-current）、閱讀進度，右邊有「回到頂端」。
 * 項目的 id 是頁面上區塊的 id；頁面上找不到的區塊（例如這個縣市沒有的）不會進進度條的判斷。
 * label 是目錄上方的小標（外籍看護頁的「照申請順序看」），其他頁不放。
 */
export default function GoalToc({ items, label, ordered = false }: { items: TocItem[]; label?: string; ordered?: boolean }) {
  const numbered = ordered ? items.filter((i) => !i.extra) : [];
  const extras = ordered ? items.filter((i) => i.extra) : items;
  const cols = extras.length === 1 ? 1 : extras.length % 2 === 0 && extras.length !== 6 ? 2 : 3;
  const tocRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [cur, setCur] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const key = items.map((i) => i.id).join("|");

  useEffect(() => {
    const toc = tocRef.current;
    const bar = barRef.current;
    if (!toc || !bar) return;
    const ids = key.split("|");
    const header = document.querySelector<HTMLElement>("header.tw-site");
    const root = toc.closest<HTMLElement>(".tw-goal") ?? document.body;
    let raf = 0;

    const update = () => {
      raf = 0;
      const navBottom = Math.max(0, header ? header.getBoundingClientRect().bottom : 0);
      // 錨點跳轉要留出導覽列加進度條的高度
      document.documentElement.style.setProperty("--tw-smt", `${Math.round(navBottom + PROGRESS_BAR_H + 16)}px`);
      const anchor = toc.querySelector("ol") ?? toc;
      const visible = anchor.getBoundingClientRect().bottom < navBottom + PROGRESS_BAR_H;
      setShow(visible);
      if (!visible) return;
      bar.style.top = `${navBottom}px`;
      // 比跳轉後標題停的位置（導覽列＋進度條＋16）多留一段，還沒載入完成就按目錄跳轉時也算對
      const line = navBottom + PROGRESS_BAR_H + 72;
      let now: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) now = id;
      }
      setCur(now);
      const r = root.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (navBottom - r.top) / Math.max(1, r.height - window.innerHeight + navBottom)));
      setPct(Math.round(ratio * 100));
    };
    const onEvent = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onEvent, { passive: true });
    window.addEventListener("resize", onEvent);
    // 展開區打開、縣市切換都會改變頁面高度
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onEvent);
    ro?.observe(root);
    if (header) ro?.observe(header);
    return () => {
      window.removeEventListener("scroll", onEvent);
      window.removeEventListener("resize", onEvent);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      document.documentElement.style.removeProperty("--tw-smt");
    };
  }, [key]);

  // 目前所在區變了，讓它在進度條（窄螢幕會橫向捲動）裡看得到
  useEffect(() => {
    const inner = innerRef.current;
    const a = inner?.querySelector<HTMLElement>("[aria-current]");
    if (inner && a) inner.scrollLeft = Math.max(0, a.offsetLeft - 16);
  }, [cur, show]);

  const toTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });

  return (
    <>
      <nav
        ref={tocRef}
        className={ordered ? "tw-jd" : "tw-jd tw-jd-flat"}
        aria-label="本頁內容"
        style={{ "--n": Math.min(Math.max(numbered.length, 1), 5), "--cols": cols } as CSSProperties}
      >
        {ordered && label && <p className="tw-jd-lb">{label}</p>}
        {ordered && (
        <ol>
          {numbered.map((it, i) => (
            <li key={it.id}>
              <a href={`#${it.id}`} onClick={() => openTarget(it.id)}>
                <span className="tw-no" aria-hidden="true">
                  {i + 1}
                </span>
                <b>{it.title}</b>
                {it.k && (
                  <span className="tw-k">
                    <Key text={it.k} />
                  </span>
                )}
              </a>
            </li>
          ))}
        </ol>
        )}
        {extras.length > 0 && (
          <div className="tw-jd-more">
            {ordered && <p className="tw-jd-lb">另外</p>}
            <ul>
              {extras.map((it) => (
                <li key={it.id}>
                  <a href={`#${it.id}`} onClick={() => openTarget(it.id)}>
                    <b>{it.title}</b>
                    {it.k && (
                      <span className="tw-k">
                        <Key text={it.k} />
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <nav ref={barRef} className="tw-ptop" aria-label="本頁進度" hidden={!show}>
        <div className="tw-ptop-in" ref={innerRef}>
          {numbered.map((it, i) => (
            <Fragment key={it.id}>
              {i > 0 && (
                <span className="tw-ar" aria-hidden="true">
                  ›
                </span>
              )}
              <a href={`#${it.id}`} aria-current={cur === it.id ? "location" : undefined} onClick={() => openTarget(it.id)}>
                <span className="tw-n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="tw-t">{it.title}</span>
              </a>
            </Fragment>
          ))}
          {ordered && extras.length > 0 && <span className="tw-sep" aria-hidden="true" />}
          {extras.map((it) => (
            <a key={it.id} className="tw-ex" href={`#${it.id}`} aria-current={cur === it.id ? "location" : undefined} onClick={() => openTarget(it.id)}>
              <span className="tw-t">{it.title}</span>
            </a>
          ))}
          <button type="button" className="tw-totop" onClick={toTop}>
            ↑ 回到頂端
          </button>
        </div>
        <span className="tw-pbar" role="progressbar" aria-label="閱讀進度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ width: `${pct}%` }} />
      </nav>
    </>
  );
}
