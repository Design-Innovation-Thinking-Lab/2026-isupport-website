import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// 2026-11-19 換新 UI 第 ⑤⑥ 步：新增的 tw- 類別一開始就撞過三次既有的名字（tw-all 是「看全部照顧資源」按鈕的外框、
// tw-pbar 是目標頁的頂部進度條、tw-mhead 是展開選單的標題），整頁因此排版錯亂，jsdom 看不出來。
// 這裡把「⑤⑥」區塊裡新定義的類別，拿去對區塊之前的樣式表，同名就失敗。
const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const MARK = "⑤⑥ 問答、結果";
const at = css.indexOf(MARK);
const before = css.slice(0, at);
const block = css.slice(at, css.indexOf("/* ===== TW iSupport UI END ===== */"));

/** 區塊裡每條規則的選擇器，取出裡面每個 .tw- 類別 */
const classesIn = (src: string): Set<string> => {
  const out = new Set<string>();
  for (const rule of src.matchAll(/(^|\})\s*([^{}@]+)\{/g)) {
    for (const m of rule[2].matchAll(/\.(tw-[a-z0-9-]+)/g)) out.add(m[1]);
  }
  return out;
};

/** 這一步刻意沿用、加強的既有類別（目標頁共用的頁首、卡片、按鈕等）：同名是刻意的，不算撞名 */
const EXTENDED = new Set(["tw-page", "tw-goal", "tw-wrap", "tw-card", "tw-cards", "tw-cta", "tw-ghero", "tw-ico", "tw-gl", "tw-btn", "tw-btn-line", "tw-back", "tw-city", "tw-onote", "tw-logo", "tw-sec"]);

describe("換新 UI ⑤⑥ 新增的 tw- 類別不撞既有的名字", () => {
  it("找得到區塊（避免這支測試因為標記改了而空跑）", () => {
    expect(at).toBeGreaterThan(0);
    expect(classesIn(block).size).toBeGreaterThan(40);
  });

  it("區塊裡的類別，在區塊之前的樣式表沒有同名定義（刻意沿用的除外）", () => {
    const earlier = classesIn(before);
    const clashes = [...classesIn(block)].filter((c) => earlier.has(c) && !EXTENDED.has(c));
    expect(clashes).toEqual([]);
  });

  it("檢查本身有效：拿撞過的 tw-all、tw-pbar、tw-mhead 去對，都會被抓到", () => {
    const earlier = classesIn(before);
    for (const c of ["tw-all", "tw-pbar", "tw-mhead"]) expect(earlier.has(c), c).toBe(true);
  });
});
