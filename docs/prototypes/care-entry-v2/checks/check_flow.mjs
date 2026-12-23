// 檢查 3：判斷流程。結果 R1～R12 各走一次，主標題、說明句、按鈕、怎麼做、下一步與 care-list 原型一致；
// 另外把題目的出現條件與結果判定在全部答案組合上和 care-list 逐組比對。
import fs from "node:fs";
import { createRequire } from "node:module";
import { boot, walk, R, ok, finish, onePrimary, root, CARE_LIST } from "./lib.mjs";

const require = createRequire(root + "/package.json");
const { JSDOM } = require("jsdom");
const clWin = new JSDOM(fs.readFileSync(CARE_LIST, "utf8"), { runScripts: "dangerously", url: "http://localhost/cl.html", pretendToBeVisual: true,
  beforeParse(w) { w.scrollTo = () => {}; } }).window;
const cl = (code) => clWin.eval(code);
const GLOSS_TEXTS = cl("GLOSS.map((g) => g[1])");
const strip = (t) => GLOSS_TEXTS.reduce((s, g) => s.split("（" + g + "）").join(""), String(t || "")).replace(/<[^>]+>/g, "").replace(/\s+/g, "");

/* care-list 的結果模型：設定答案後直接呼叫 resultModel */
function clModel(a) {
  clWin.__a = JSON.parse(JSON.stringify(a));
  return JSON.parse(cl(`(() => { state.ans = window.__a; if (state.ans.city) state.city = state.ans.city; const n = resolveResult(state.ans); const M = resultModel(n); return JSON.stringify({ n, title: M.title, lead: M.lead, cta: M.cta && M.cta.label, ctaHref: M.cta && M.cta.href, applied: M.applied, how: M.how, after: M.after, afterNote: M.afterNote, codo: M.codo && M.codo.title, near: nearUnits(M.near || "cc").map((u) => u.name) }); })()`));
}

const CASES = [
  [1, "已經有個管師", { stage: "cm" }],
  [2, "已申請、在等評估（臺北）", { stage: "waiting", city: "taipei" }],
  [2, "已申請、在等評估（新北）", { stage: "waiting", city: "newtaipei" }],
  [3, "已確診、生活自理（臺北大安）", { stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" }],
  [3, "已確診、生活自理（新北板橋）", { stage: "none", dx: "confirmed", life: "rarely", city: "newtaipei", district: "板橋區" }],
  [4, "懷疑失智、生活自理（臺北文山）", { stage: "none", dx: "suspect", life: "rarely", city: "taipei", district: "文山區" }],
  [4, "懷疑失智、生活自理（新北蘆洲）", { stage: "none", dx: "suspect", life: "rarely", city: "newtaipei", district: "蘆洲區" }],
  [5, "沒有懷疑失智、生活自理", { stage: "none", dx: "none", life: "rarely", city: "taipei" }],
  [6, "住院中（臺北）", { stage: "none", dx: "suspect", life: "most", inpatient: "yes", city: "taipei" }],
  [6, "住院中（新北、已確診）", { stage: "none", dx: "confirmed", life: "some", inpatient: "yes", city: "newtaipei" }],
  [7, "日常生活不確定", { stage: "none", dx: "suspect", life: "unsure", inpatient: "no", city: "taipei" }],
  [8, "已確診、需要人幫忙（臺北）", { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" }],
  [8, "已確診、需要人幫忙（新北）", { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "newtaipei" }],
  [9, "有身分條件（臺北）", { stage: "none", dx: "none", life: "some", inpatient: "no", elder: ["age65", "cert"], city: "taipei" }],
  [9, "原住民、懷疑失智（新北）", { stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["indigenous"], city: "newtaipei" }],
  [10, "不符身分、懷疑失智（臺北中山）", { stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["none"], city: "taipei", district: "中山區" }],
  [11, "不符身分、沒有懷疑失智（新北）", { stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["none"], city: "newtaipei" }],
  [12, "身分不確定（臺北）", { stage: "none", dx: "suspect", life: "some", inpatient: "no", elder: ["unsure"], city: "taipei" }],
];

const rowsSeen = new Set();
for (const [row, name, a] of CASES) {
  const b = boot();
  walk(b, a);
  const r = R(b), m = clModel(a);
  rowsSeen.add(r.row);
  onePrimary(b, `結果頁 第 ${row} 列（${name}）`);
  ok(`第 ${row} 列（${name}）：判定落在第 ${row} 列，與 care-list 相同`, r.row === row && m.n === row, `v2 ${r.row} care-list ${m.n}`);
  ok(`第 ${row} 列（${name}）：主標題與 care-list 一致`, r.title === m.title, `「${r.title}」`);
  ok(`第 ${row} 列（${name}）：說明句與 care-list 一致`, strip(r.lead) === strip(m.lead));
  ok(`第 ${row} 列（${name}）：主要按鈕文字與連結和 care-list 一致`, r.cta === m.cta && (m.ctaHref.startsWith("#") || r.ctaEl.getAttribute("href") === m.ctaHref), `${r.cta} ${r.ctaEl && r.ctaEl.getAttribute("href")}`);
  ok(`第 ${row} 列（${name}）：按鈕下方一句、怎麼做、下一步與 care-list 一致`, strip(r.applied) === strip(m.applied) && strip(r.how) === strip("怎麼做" + m.how.join("")) && strip(r.after) === strip("下一步" + m.after.join("") + (m.afterNote || "")));
  ok(`第 ${row} 列（${name}）：同時可以做的標題一致`, m.codo ? (r.codo || "").startsWith(m.codo) : r.codo === null);
  if (row === 3 || row === 4 || row === 10) {
    const names = [...b.d.querySelectorAll("#r-near .near-name")].map((e) => e.textContent);
    ok(`第 ${row} 列（${name}）：附近的單位名單與 care-list 相同（${names.length} 家）`, JSON.stringify(names) === JSON.stringify(m.near));
  }
  ok(`第 ${row} 列（${name}）：從首頁進來，返回按鈕寫「回到照顧資源首頁」`, !!b.find("[data-act='to-goal']", "回到照顧資源首頁"));
  ok(`第 ${row} 列（${name}）：沒有程式錯誤`, b.errors.length === 0, b.errors.join("|"));
}
ok("12 個結果列各至少走過一次", rowsSeen.size === 12, [...rowsSeen].sort((x, y) => x - y).join(","));

/* 全部答案組合：題目出現條件與結果判定逐組和 care-list 比對 */
{
  const v2 = boot().w;
  const opts = (xs) => [undefined, ...xs];
  const elders = [undefined, [], ["age65"], ["indigenous"], ["cert"], ["age65", "cert"], ["none"], ["unsure"]];
  let n = 0, bad = 0;
  for (const stage of opts(["none", "waiting", "cm", "unsure", ""]))
    for (const dx of opts(["confirmed", "suspect", "unsure", "none", ""]))
      for (const life of opts(["most", "some", "rarely", "unsure", ""]))
        for (const inpatient of opts(["yes", "no"]))
          for (const elder of elders) {
            const js = JSON.stringify({ stage, dx, life, inpatient, elder }); n++;
            const code = `(() => { const a = ${js}; return JSON.stringify([resolveResult(a), seqFor(a), needsDistrict(a)]); })()`;
            if (v2.eval(code) !== cl(code)) { bad++; if (bad < 4) console.log("  不同：", js); }
          }
  ok(`判定與題目出現條件：${n} 組答案，v2 與 care-list 完全相同`, bad === 0, `不同 ${bad} 組`);
}
finish();
