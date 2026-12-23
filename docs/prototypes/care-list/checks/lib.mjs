// 照顧清單原型的測試共用工具：載入 index.html 到 jsdom，提供操作與讀取的小函式。
// HTML_FILE 環境變數可以換成別的檔（故意弄壞的副本）。
import fs from "node:fs";
import { createRequire } from "node:module";

import { fileURLToPath } from "node:url";
// repo 根目錄：這支檔案往上四層（checks → 原型資料夾 → prototypes → docs）
export const root = fileURLToPath(new URL("../../../..", import.meta.url)).replace(/[\\/]$/, "").replace(/\\/g, "/");
export const file = process.env.HTML_FILE || root + "/docs/prototypes/care-list/index.html";
export let html = fs.readFileSync(file, "utf8");
export const md = fs.readFileSync(root + "/docs/臺北市服務_線上線下_2026-11-07.md", "utf8");
export const mdNT = fs.readFileSync(root + "/docs/新北市服務_線上線下_2026-11-07.md", "utf8");
export const ntRoster = JSON.parse(fs.readFileSync(new URL("./fixtures/newtaipei_daycare.json", import.meta.url), "utf8")).items;
export const json =fs.readFileSync(root + "/data/taipei-care-resources.json", "utf8");
export const jd = JSON.parse(json);
const require = createRequire(root + "/package.json");
const { JSDOM } = require("jsdom");

let fails = 0;
export const ok = (label, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (extra ? "  " + extra : "")); };
export const finish = () => { console.log(fails ? `FAILS ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0); };

export const TOPICS = ["白天有人照顧", "讓自己喘口氣", "出門就醫", "輔具與居家改善", "經濟補助", "預防走失", "其他"];
// district：只有臺北市的版本；place：縣市功能打開時，縣市與行政區合在同一題。兩者都對應程式裡的 district 題
// 2026-11-08：ltc 題改成問照管專員有沒有到家裡評估過（題目不出現「長照等級」）；新增 elder 長輩身分題（複選）
// 2026-11-08 再加 life 日常生活題（主題題之後、長照評估題之前，一定會問）
export const T = { topic: "現在最想解決什麼？", life: "長輩洗澡、穿衣、上廁所、走路，需要別人幫忙嗎？", ltc: "有沒有照管專員到家裡評估過？", day: "白天家裡有沒有人？", district: "住在哪一區？", dx: "長輩有沒有確診失智？", elder: "長輩是哪一種身分？", aid: "長輩有沒有領中低收入老人生活津貼？", place: "住在哪個縣市、哪一區？" };
export const QKEY = Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k]));
QKEY[T.place] = "district";
export const SECTION = { topic: "照顧需求", life: "日常生活", ltc: "長照評估", day: "白天照顧", district: "居住地", dx: "確診狀況", elder: "長輩身分", aid: "津貼" };
export const LTC_APPLY = jd.action_resources.find((r) => r.id === "ltc_apply").primary_action_url;
export const LTC_PROGRESS = jd.action_resources.find((r) => r.id === "ltc_progress").primary_action_url;

/* 名冊（臺北、新北各一段）以外的程式碼與文字（名冊裡有機構法定全名，禁用詞另外查） */
export const outsideRoster = (h = html) => {
  let t = h;
  for (const k of ["DAYCENTERS", "NT_DAYCENTERS", "UNITS", "CITES"]) {
    const b = t.indexOf(`/*${k}_BEGIN*/`), e = t.indexOf(`/*${k}_END*/`);
    if (b < 0 || e < 0) throw new Error("roster markers missing: " + k);
    t = t.slice(0, b) + t.slice(e);
  }
  return t;
};
/* 縣市功能關閉的版本：check.mjs、check_form.mjs 測的是只有臺北市的流程（沒有縣市題），用這份。
   縣市功能打開時的流程由 check_city.mjs 測。 */
export const htmlT = html.replace("const SHOW_CITY = true;", "const SHOW_CITY = false;");
if (htmlT === html && html.includes("const SHOW_CITY = true;")) throw new Error("variant build failed");

export function boot(opts = {}) {
  const src = opts.html || html;
  const errors = [];
  const dom = new JSDOM(src, { runScripts: "dangerously", url: "http://localhost/proto.html", pretendToBeVisual: true,
    beforeParse(w) { w.scrollTo = () => {}; w.document.execCommand = () => true; w.addEventListener("error", (e) => errors.push(e.message)); if (opts.pre) opts.pre(w); } });
  const w = dom.window, d = w.document, $ = (id) => d.getElementById(id);
  const api = {
    w, d, $, errors, SVCS: w.eval("SVCS"), DATA: w.eval("DATA"), state: () => w.eval("state"),
    view: () => ["entry-view", "form-view", "result-view"].find((id) => !$(id).hidden),
    /* 頁面上所有文字（含目前收起的區塊），不含 script 裡的程式與註解 */
    pageText: () => { const c = d.body.cloneNode(true); c.querySelectorAll("script").forEach((s) => s.remove()); return c.textContent; },
    ids: () => [...d.querySelectorAll("#cards .card")].map((c) => c.dataset.id),
    n: () => Number($("count-n").textContent),
    card: (id) => d.querySelector(`#cards .card[data-id="${id}"]`),
    // 首頁
    start: () => d.querySelector('#entry [data-act="start"]').click(),
    browse: () => $("browse-all").click(),
    home: () => $("r-home").click(),
    // 2026-11-08 起沒有分類卡，分類改用首頁「全部照顧資源」篩選裡的「照顧需求」勾選
    cat: (t) => { api.tick("topic", t); },
    // 篩選：勾選清單
    box: (g, v) => { const e = d.querySelector(`#f-${g} input[value="${v}"]`); if (!e) throw new Error("no checkbox " + g + v); return e; },
    tick: (g, v) => { api.box(g, v).click(); },
    checked: (g) => [...d.querySelectorAll(`#f-${g} input:checked`)].map((e) => e.value),
    choose: (v) => { const s = $("district"); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); },
    clear: () => $("clear-top").click(),
    // 待辦
    // 2026-11-08 起長照服務合併成一張長照卡：長照服務沒有自己的按鈕，改按長照卡的「加入待辦：申請長照」（整組加入或移除）
    toggle: (id) => {
      const own = d.querySelector(`.card[data-id="${id}"] [data-act="toggle"]`);
      if (own) return own.click();
      // 長照服務：還沒有任何長照在待辦就整組加入；已加入就不動（移除請用 toggleLtc）
      const b = d.querySelector('#ltc-bundle [data-act="toggle-ltc"]');
      if (b && b.textContent.trim() !== "移除") b.click();
    },
    toggleLtc: () => d.querySelector('#ltc-bundle [data-act="toggle-ltc"]').click(),
    listIds: () => [...d.querySelectorAll("#list-items .li-item:not(.li-item--ltc), #list-items .li-sub")].map((c) => c.dataset.id),
    check: (el, v) => { el.checked = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); },
    steps: () => [...d.querySelectorAll("#plan > .plan-step")].map((li) => ({ key: li.dataset.step, title: li.querySelector(".plan-title").textContent, text: li.textContent, el: li })),
    shareBtn: () => d.querySelector('[data-act="share"]'),
    share: () => { d.querySelector('[data-act="share"]').click(); return $("share-text").value; },
    // 一題一頁表單
    formN: () => Number($("form-n").textContent),
    title: () => $("fq-title").textContent,
    // 2026-11-08 起畫面不再顯示「第 n 題／共 m 題」，題數改從進度條的 aria 屬性讀（aria-valuenow／aria-valuemax）
    prog: () => { const s = $("fsteps"); return s.getAttribute("aria-valuenow") + "/" + s.getAttribute("aria-valuemax"); },
    // 方塊選項是 button：複選題用 aria-pressed，單選題用 aria-checked
    opt: (q, v) => { const b = d.querySelector(`#form-card [data-fopt="${q}"][value="${v}"]`); if (!b) throw new Error("no option " + q + v); b.click(); },
    optEl: (q, v) => d.querySelector(`#form-card [data-fopt="${q}"][value="${v}"]`),
    isOn: (q, v) => { const e = d.querySelector(`#form-card [data-fopt="${q}"][value="${v}"]`); return !!e && (e.getAttribute("aria-checked") === "true" || e.getAttribute("aria-pressed") === "true"); },
    onVals: (q) => [...d.querySelectorAll(`#form-card [data-fopt="${q}"]`)].filter((e) => e.getAttribute("aria-checked") === "true" || e.getAttribute("aria-pressed") === "true").map((e) => e.value),
    act: (a) => { const b = d.querySelector(`#form-card [data-act="${a}"]`); if (!b) throw new Error("no button " + a); b.click(); },
    sel: (v) => { const s = $("fq-district"); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); },
    selCity: (v) => { const s = $("fq-city"); if (!s) throw new Error("no city select"); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); },
    // 摘要裡「有答案」的項目；跳過的題目（顯示「未回答」＋「補答」）用 skippedItems 讀
    sumItems: () => [...d.querySelectorAll("#summary .sum-item:not(.sum-item--skipped) > span:first-child")].map((e) => e.textContent),
    skippedItems: () => [...d.querySelectorAll("#summary .sum-item--skipped > span:first-child")].map((e) => e.textContent),
    // 2026-11-08 起摘要只有一個「修改回答」：從第一題走到題目 q（city 併在居住地題）
    edit: (q) => {
      d.querySelector('#summary [data-act="edit-all"]').click();
      const target = q === "city" ? "district" : q;
      for (let i = 0; i < 8 && api.state().step !== target && api.view() === "form-view"; i++) api.forward();
    },
    // 下一題；先前略過、還沒答的題目按鈕停用時改按「略過」
    forward: () => { const n = d.querySelector('#form-card [data-act="fnext"]'); if (n && !n.disabled) n.click(); else d.querySelector('#form-card [data-act="fskip"]').click(); },
    // 修改中按「下一題」直到回到列表
    editDone: () => { for (let i = 0; i < 8 && api.view() === "form-view"; i++) api.forward(); },
  };
  return api;
}

export const bootT = (o = {}) => boot({ ...o, html: o.html || htmlT });

/* 依序答完整份表單。a：{ topics, city, ltc, day, district, dx, aid }；沒給的題目就跳過；答完停在列表。
   city 在居住地題用縣市下拉選（縣市功能打開時） */
export function fill(b, a = {}) {
  b.start();
  for (let g = 0; g < 10 && b.view() === "form-view"; g++) {
    const q = QKEY[b.title()];
    if (q === "topic") { if (a.topics && a.topics.length) { a.topics.forEach((x) => b.opt("topic", x)); b.act("fnext"); } else b.act("fskip"); }
    else if (q === "district") {
      if (a.city && b.$("fq-city")) b.selCity(a.city);
      if (a.district) b.sel(a.district);
      if (a.district || a.city) b.act("fnext"); else b.act("fskip");
    }
    else if (q === "elder") { if (a.elder && a.elder.length) { a.elder.forEach((x) => b.opt("elder", x)); b.act("fnext"); } else b.act("fskip"); }
    else if (a[q]) { b.opt(q, a[q]); b.act("fnext"); }
    else b.act("fskip");
  }
  return b;
}

/* ===== 2026-11-08 user flow 版（FEATURE-MAP「白天照顧路徑的 user flow」）的共用工具 ===== */
export const NQ = { stage: "目前進行到哪一步？", dx: "長輩有沒有確診失智？", life: "洗澡、穿衣、上廁所、走路，長輩需要別人幫忙嗎？",
  inpatient: "長輩現在住院中嗎？", elder: "長輩符合哪些條件？", city: "住在哪個縣市？" };

/* 依序點選題目走到結果頁。a：{ stage, dx, life, inpatient, elder:[…], city, district, skip:[題目鍵…] }
   skip 列出的題目按「跳過這題」；第 4 題（inpatient）與第 6 題（city）沒有跳過，不能列在 skip。
   回傳 { asked: 依序出現過的題目鍵, b }；走不到結果頁就丟錯 */
export function walk(b, a = {}) {
  const skip = a.skip || [], asked = [];
  b.start();
  for (let g = 0; g < 10 && b.view() === "form-view"; g++) {
    const q = b.state().step;
    asked.push(q);
    if (b.title() !== NQ[q]) throw new Error("title mismatch " + q + ": " + b.title());
    if (skip.includes(q)) { b.act("fskip"); continue; }
    if (q === "city") {
      if (!a.city) throw new Error("walk: city required");
      b.selCity(a.city);
      if (a.district) { if (!b.$("fq-district")) throw new Error("walk: district select not shown"); b.sel(a.district); }
      b.act("fnext");
    } else if (q === "elder") {
      if (!a.elder || !a.elder.length) throw new Error("walk: elder required");
      a.elder.forEach((x) => b.opt("elder", x)); b.act("fnext");
    } else {
      if (!a[q]) throw new Error("walk: answer required for " + q);
      b.opt(q, a[q]); b.act("fnext");
    }
  }
  if (b.view() !== "result-view") throw new Error("walk: did not reach result, at " + b.view() + " " + b.state().step);
  return { asked, b };
}
/* 結果頁首屏的各個部分（文字） */
export const R = (b) => {
  const t = (id) => (b.$(id) ? b.$(id).textContent.trim() : null);
  const main = b.$("r-main");
  return { row: main ? Number(main.dataset.row) : null, title: t("r-title"), lead: t("r-lead"), cta: t("r-cta-main"), cta2: t("r-cta-2"),
    ctaEl: b.$("r-cta-main"), how: t("r-how"), applied: t("r-applied"), after: t("r-after"), codo: t("r-codo"), near: t("r-near"),
    unsure: t("r-unsure"), lost: t("lost"), summary: t("r-summary"), next: t("next-text"), layer2: b.$("layer2") };
};
/* 結果頁第二層以外的文字 */
export const outsideLayer2 = (b) => { const c = b.$("result-view").cloneNode(true); const l = c.querySelector("#layer2"); if (l) l.remove(); return c.textContent; };
