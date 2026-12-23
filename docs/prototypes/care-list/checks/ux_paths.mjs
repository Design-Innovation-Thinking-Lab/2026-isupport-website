// 用 Playwright（系統 Edge）實際走三條使用者路徑（2026-11-08 user flow 版），量每一題的「下一題」按鈕、結果頁主要按鈕是否在第一個螢幕內，並截圖。
// 路徑：A 臺北申請長照（筆電）、B 住院出院準備（手機）、C 新北失智據點（手機）、D 首頁（手機兩種寬度：開始按鈕在第一個螢幕內、「瀏覽全部照顧資源」捲到資源區塊標題）。
// 用法：node ux_paths.mjs <輸出資料夾>。有任何一題的按鈕不在第一個螢幕內，最後一行印 NOT VISIBLE 並以失敗結束。
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// repo 根目錄：這支檔案往上四層（checks → 原型資料夾 → prototypes → docs）
const root = fileURLToPath(new URL("../../../..", import.meta.url)).replace(/[\\/]$/, "").replace(/\\/g, "/");
const { chromium } = createRequire(root + "/package.json")("playwright");
const OUT = process.argv[2];
if (!OUT) { console.log("用法：node ux_paths.mjs <輸出資料夾>"); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const URL = "file:///" + root + "/docs/prototypes/care-list/index.html";
const report = [];
let hidden = 0;
const log = (j, step, m) => { report.push({ j, step, ...m }); console.log(`[${j}] ${step}`, JSON.stringify(m)); };

async function metrics(page) {
  return page.evaluate(() => {
    const vh = innerHeight, doc = document.documentElement.scrollHeight;
    const cta = document.querySelector('#form-card [data-act="fnext"]');
    const r = cta ? cta.getBoundingClientRect() : null;
    return { vh, doc, scroll: doc > vh + 2, ctaBottom: r ? Math.round(r.bottom + scrollY) : null, ctaVisible: r ? r.bottom <= vh : null };
  });
}
async function shot(page, j, name, full = false) { await page.screenshot({ path: path.join(OUT, `${j}_${name}.png`), fullPage: full }); }
async function next(page) {
  const n = page.locator('#form-card [data-act="fnext"]');
  if (await n.count() && await n.isEnabled()) await n.click(); else await page.locator('#form-card [data-act="fskip"]').click();
}
async function walkForm(page, j, answers) {
  for (let i = 0; i < 8; i++) {
    if (await page.locator("#form-view").isHidden()) break;
    const step = await page.evaluate(() => state.step);
    const a = answers[step];
    if (a) await a(page);
    const m = await metrics(page);
    if (m.ctaVisible !== true) hidden++;
    log(j, "form:" + step, m);
    await shot(page, j, `form_${i + 1}_${step}`);
    await next(page);
  }
}
const pick = (q, v) => async (p) => { for (const x of [].concat(v)) await p.locator(`#form-card [data-fopt="${q}"][value="${x}"]`).click(); };
const place = (city, district) => async (p) => { await p.selectOption("#fq-city", city); if (district) await p.selectOption("#fq-district", district); };
async function resultMetrics(page, j) {
  const m = await page.evaluate(() => {
    const vh = innerHeight, t = document.getElementById("r-title").getBoundingClientRect(), c = document.getElementById("r-cta-main");
    const r = c ? c.getBoundingClientRect() : null;
    return { vh, row: document.getElementById("r-main").dataset.row, title: document.getElementById("r-title").textContent, titleBottom: Math.round(t.bottom), ctaBottom: r ? Math.round(r.bottom) : null, ctaVisible: r ? r.bottom <= vh : null };
  });
  if (m.ctaVisible !== true) hidden++;
  log(j, "result", m);
  await shot(page, j, "result_top");
}

const browser = await chromium.launch({ headless: true, channel: "msedge" });
const errors = [];
async function newPage(vp, mobile = false) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(URL); await page.waitForLoadState("load");
  return page;
}

// A：臺北申請長照、筆電（1366×768 扣掉瀏覽器上方約 110px）→ 第 8 列
{
  const j = "A_taipei_apply_laptop", page = await newPage({ width: 1366, height: 657 });
  log(j, "home", { doc: await page.evaluate(() => document.documentElement.scrollHeight) });
  await shot(page, j, "home");
  await page.locator('#entry [data-act="start"]').click();
  await walkForm(page, j, { stage: pick("stage", "none"), dx: pick("dx", "confirmed"), life: pick("life", "most"), inpatient: pick("inpatient", "no"), city: place("taipei") });
  await resultMetrics(page, j);
  await page.locator("#layer2 > summary").click();
  await shot(page, j, "layer2_open");
  await page.close();
}

// B：住院出院準備、手機（390×844，扣掉網址列約 120px）→ 第 6 列
{
  const j = "B_hospital_mobile", page = await newPage({ width: 390, height: 724 }, true);
  await shot(page, j, "home");
  await page.locator('#entry [data-act="start"]').click();
  await walkForm(page, j, { stage: pick("stage", "none"), dx: pick("dx", "suspect"), life: pick("life", "most"), inpatient: pick("inpatient", "yes"), city: place("taipei") });
  await resultMetrics(page, j);
  await page.locator("#lost").scrollIntoViewIfNeeded();
  await shot(page, j, "lost_question");
  await page.close();
}

// C：新北失智據點、手機 → 第 3 列；答走失選答「有」
{
  const j = "C_newtaipei_unit_mobile", page = await newPage({ width: 390, height: 724 }, true);
  await page.locator('#entry [data-act="start"]').click();
  await walkForm(page, j, { stage: pick("stage", "none"), dx: pick("dx", "confirmed"), life: pick("life", "rarely"), city: place("newtaipei", "板橋區") });
  await resultMetrics(page, j);
  await page.locator('#lost [data-act="lost"][data-v="yes"]').click();
  await page.locator("#lost-card").scrollIntoViewIfNeeded();
  await shot(page, j, "lost_card");
  await page.locator("#next-steps").scrollIntoViewIfNeeded();
  await shot(page, j, "next_steps");
  await page.close();
}

// D：首頁（入口下方接「全部照顧資源」）。手機第一個螢幕要看得到「開始」按鈕；「瀏覽全部照顧資源」小連結要捲到資源區塊標題，不是頁首
for (const [tag, vp] of [["D_home_mobile_390", { width: 390, height: 724 }], ["D_home_mobile_360", { width: 360, height: 640 }]]) {
  const page = await newPage(vp, true);
  const m = await page.evaluate(() => {
    const vh = innerHeight, b = document.querySelector('#entry [data-act="start"]').getBoundingClientRect(), h = document.getElementById("all-h").getBoundingClientRect();
    return { vh, startBottom: Math.round(b.bottom), startVisible: b.top >= 0 && b.bottom <= vh, resourcesHeadingTop: Math.round(h.top), resourcesBelowFold: h.top >= vh };
  });
  if (m.startVisible !== true) hidden++;
  log(tag, "home", m);
  await shot(page, tag, "home");
  await page.locator("#browse-all").click();
  await page.waitForTimeout(600);
  const s = await page.evaluate(() => ({ scrollY: Math.round(scrollY), headingTop: Math.round(document.getElementById("all-h").getBoundingClientRect().top), focus: document.activeElement && document.activeElement.id }));
  // 標題要在螢幕上方一小段內（不是 scrollY 為 0 的頁首）
  if (!(s.scrollY > 0 && s.headingTop >= -2 && s.headingTop < 160)) { hidden++; console.log("NOT VISIBLE 瀏覽全部照顧資源沒有捲到標題", JSON.stringify(s)); }
  log(tag, "browse-all", s);
  await shot(page, tag, "after_browse_all");
  await page.close();
}

fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ report, errors }, null, 2), "utf8");
console.log("errors:", errors.length ? errors.join(" | ") : "none");
await browser.close();
console.log(hidden ? `NOT VISIBLE ${hidden}` : "ALL VISIBLE");
process.exit(hidden || errors.length ? 1 : 0);
