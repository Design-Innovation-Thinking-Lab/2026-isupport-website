// 照顧資源入口 v2 原型的測試共用工具：載入 index.html 到 jsdom，用點擊操作、讀取畫面。
// HTML_FILE 環境變數可以換成別的檔（故意弄壞的副本）。
import fs from "node:fs";
import { createRequire } from "node:module";

import { fileURLToPath } from "node:url";
// repo 根目錄：這支檔案往上四層（checks → 原型資料夾 → prototypes → docs）
export const root = fileURLToPath(new URL("../../../..", import.meta.url)).replace(/[\\/]$/, "").replace(/\\/g, "/");
export const V2_DIR = root + "/docs/prototypes/care-entry-v2";
export const CARE_LIST = root + "/docs/prototypes/care-list/index.html";
export const BREADBOARD = root + "/docs/breadboard_照顧資源入口_v2_2026-11-09.md";
export const file = process.env.HTML_FILE || V2_DIR + "/index.html";
export const html = fs.readFileSync(file, "utf8");
const require = createRequire(root + "/package.json");
const { JSDOM } = require("jsdom");

let fails = 0;
export const ok = (label, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (extra ? "  " + extra : "")); };
export const finish = () => { console.log(fails ? `FAILS ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0); };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 載入頁面。opts.pre(window)：頁面程式執行前先設定環境（例如 navigator.share、execCommand、QUERY_DELAY_MS） */
export function boot(opts = {}) {
  const errors = [];
  const dom = new JSDOM(opts.html || html, { runScripts: "dangerously", url: "http://localhost/proto.html", pretendToBeVisual: true,
    beforeParse(w) {
      w.scrollTo = () => {}; w.document.execCommand = () => true; w.QUERY_DELAY_MS = 20;
      w.addEventListener("error", (e) => errors.push(e.message));
      if (opts.pre) opts.pre(w);
    } });
  const w = dom.window, d = w.document, $ = (id) => d.getElementById(id);
  const screenEl = () => d.querySelector("#screen .screen");
  const api = {
    w, d, $, errors, dom,
    screen: () => screenEl().dataset.screen,
    param: () => screenEl().dataset.param,
    key: () => api.screen() + (api.param() ? ":" + api.param() : ""),
    text: () => screenEl().textContent.replace(/\s+/g, " ").trim(),
    state: () => w.eval("state"),
    primaries: () => [...screenEl().querySelectorAll(".primary")],
    /* 在目前畫面找按鈕或連結（用文字或選擇器） */
    find: (sel, text) => [...screenEl().querySelectorAll(sel)].find((e) => !text || e.textContent.trim() === text || e.textContent.includes(text)),
    click: (sel, text) => { const e = api.find(sel, text); if (!e) throw new Error(`找不到 ${sel} ${text || ""}（目前畫面 ${api.key()}）`); e.click(); return e; },
    go: (screen, param) => { const e = [...screenEl().querySelectorAll(`[data-go="${screen}"]`)].find((x) => param === undefined || x.dataset.param === param); if (!e) throw new Error(`找不到導覽 ${screen} ${param || ""}（目前畫面 ${api.key()}）`); e.click(); },
    act: (act, extra) => { const e = [...screenEl().querySelectorAll(`[data-act="${act}"]`)].find((x) => !extra || Object.entries(extra).every(([k, v]) => x.dataset[k] === v)); if (!e) throw new Error(`找不到動作 ${act}（目前畫面 ${api.key()}）`); e.click(); return e; },
    select: (id, v) => { const s = $(id); if (!s) throw new Error("找不到選單 " + id); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); },
    opt: (q, v) => { const b = screenEl().querySelector(`[data-opt="${q}"][value="${v}"]`); if (!b) throw new Error(`找不到選項 ${q} ${v}`); b.click(); },
    isOn: (q, v) => { const b = screenEl().querySelector(`[data-opt="${q}"][value="${v}"]`); return !!b && (b.getAttribute("aria-checked") === "true" || b.getAttribute("aria-pressed") === "true"); },
    title: () => { const h = screenEl().querySelector("h1"); return h ? h.textContent.trim() : ""; },
    place: (city, district) => { if (!$("pl-city")) api.act("place-edit"); api.select("pl-city", city); if (district) api.select("pl-district", district); },
    /* 從首頁走到某個目標頁 */
    toGoal: (g) => { api.go(g); return api; },
  };
  return api;
}

/* 每個畫面恰好一個 .primary；回傳是否通過 */
export const onePrimary = (b, label) => ok(`${label || b.key()}：恰好一個 .primary`, b.primaries().length === 1, "實際 " + b.primaries().length);

/* 依序點選判斷題走到結果頁。a：{ stage, dx, life, inpatient, elder:[…], city, district, skip:[題目鍵…] }
   回傳 { asked }。city／district 若已在別頁選過，該題不會出現（答案會被忽略）。 */
export function walk(b, a = {}) {
  const skip = a.skip || [], asked = [];
  if (b.screen() === "home") b.act("start-flow");
  for (let g = 0; g < 10 && b.screen() === "q"; g++) {
    const q = b.state().step;
    asked.push(q);
    onePrimary(b, "題目 " + q);
    if (skip.includes(q)) { b.act("skip"); continue; }
    if (q === "city") {
      if (!a.city) throw new Error("walk: city required");
      b.place(a.city, a.district);
      b.act("next");
    } else if (q === "elder") {
      a.elder.forEach((x) => b.opt("elder", x)); b.act("next");
    } else {
      if (!a[q]) throw new Error("walk: answer required for " + q);
      b.opt(q, a[q]); b.act("next");
    }
  }
  if (b.screen() !== "result") throw new Error("walk: did not reach result, at " + b.key());
  return { asked };
}
/* 結果頁各部分的文字 */
export const R = (b) => {
  const t = (id) => (b.$(id) ? b.$(id).textContent.trim() : null);
  const main = b.$("r-main");
  return { row: main ? Number(main.dataset.row) : null, title: t("r-title"), lead: t("r-lead"), cta: t("r-cta-main"), applied: t("r-applied"),
    how: t("r-how"), after: t("r-after"), codo: t("r-codo"), near: t("r-near"), summary: t("r-summary"), updated: t("r-updated"),
    ctaEl: b.$("r-cta-main") };
};
