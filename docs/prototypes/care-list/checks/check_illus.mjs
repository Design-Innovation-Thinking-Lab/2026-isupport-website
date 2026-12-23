// 插畫放進照顧清單原型後的檢查：每個 img 路徑都找得到檔、alt 為空（裝飾圖）、出現在對的位置。
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
// repo 根目錄：這支檔案往上四層（checks → 原型資料夾 → prototypes → docs）
const root = fileURLToPath(new URL("../../../..", import.meta.url)).replace(/[\\/]$/, "").replace(/\\/g, "/");
const file = process.env.HTML_FILE || root + "/docs/prototypes/care-list/index.html";
const html = fs.readFileSync(file, "utf8");
const { JSDOM } = createRequire(root + "/package.json")("jsdom");
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };

const errors = [];
const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/docs/prototypes/care-list/index.html", beforeParse(w) { w.scrollTo = () => {}; w.addEventListener("error", e => errors.push(e.message)); } });
const d = dom.window.document, w = dom.window;
const base = root + "/docs/prototypes/care-list/";
const exists = src => fs.existsSync(path.resolve(base, src));

// 首頁入口（只有一張主要入口卡，右卡拿掉）
ok(!d.querySelector("#entry-right") && d.querySelectorAll("#entry img").length === 1, "首頁只有一張入口卡、一張插畫（右卡已拿掉）");
const el = d.querySelector("#entry-main img.entry-img");
ok(el && el.getAttribute("src").endsWith("/entry-not-sure.svg") && exists(el.getAttribute("src")) && el.getAttribute("alt") === "", "入口卡有 entry-not-sure.svg、檔案存在、alt 空");
// 2026-11-08（研究者決定）：首頁入口下方直接放篩選與全部服務清單，拿掉 7 張分類卡與獨立的瀏覽頁
ok(!d.querySelector(".cat-card, #cats, #list-view"), "沒有 7 張分類卡、沒有獨立的瀏覽頁");
ok(!!d.querySelector("#entry-view #all-resources #filters") && !!d.querySelector("#entry-view #all-resources #results"), "首頁入口下方有「全部照顧資源」：篩選與服務清單");

// 列表：服務卡不放圖
ok(/--form-bg-image: url\("\.\.\/\.\.\/\.\.\/public\/illustrations\/form-background-city\.svg"\)/.test(html) && exists("../../../public/illustrations/form-background-city.svg"), "表單背景用 form-background-city.svg、檔案存在");
const cards = [...d.querySelectorAll("#cards article.card")];
ok(cards.length >= 14 && cards.every((c) => !c.querySelector("img")), cards.length + " 張服務卡（含查看說明）都沒有插畫");
ok(!d.querySelector(".count-row #to-home"), "數量列只留「清除篩選」");

// 表單：每題左欄都是 Lucide 圖示（目前沒有題目用插畫）；有的話檔案要存在
d.querySelector('[data-act="start"]').click();
const seen = {}, pick = { stage: "none", dx: "none", life: "most", inpatient: "no", elder: "age65" };
for (let i = 0; i < 8 && d.querySelector("#form-card .fillus"); i++) {
  const fi = d.querySelector("#form-card .fillus");
  seen[fi.getAttribute("data-illus")] = fi.querySelector("img.fimg")?.getAttribute("src") || (fi.querySelector("svg") ? "icon" : "none");
  const q = w.eval("state.step");
  const opt = pick[q] ? d.querySelector(`#form-card .otile[value="${pick[q]}"]`) : null;
  if (opt && !opt.classList.contains("is-on")) opt.click();
  const sel = d.querySelector("#form-card select");
  if (sel && sel.options.length > 1) { sel.selectedIndex = 1; sel.dispatchEvent(new w.Event("change", { bubbles: true })); }
  const next = d.querySelector('[data-act="fnext"]');
  if (!next || next.disabled) break;
  next.click();
}
ok(Object.keys(seen).length === 6, "六題都看過（" + Object.keys(seen).join("、") + "）");
ok(Object.values(seen).every((v) => v === "icon" || (v !== "none" && exists(v))), "每題左欄是 Lucide 圖示，或插畫檔存在");
ok(errors.length === 0, "沒有執行錯誤 " + errors.join(" | "));
console.log(fail ? `${fail} FAIL` : "ALL PASS");
process.exit(fail ? 1 : 0);
