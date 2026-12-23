// 證明 check_ux_1108.mjs 抓得到問題：對 index.html 做 13 種故意弄壞的修改（11 項每項至少一種），各存成副本，
// 用 HTML_FILE 跑 check_ux_1108.mjs，應該都有 FAIL。用法：node mutate_ux_1108.mjs <放副本的資料夾>
// 這支不是檢查（檔名不是 check*.mjs），README 的全部檢查迴圈不會跑它。
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "..", "index.html"), "utf8");
const out = process.argv[2];
if (!out) { console.error("用法：node mutate_ux_1108.mjs <放副本的資料夾>"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

// [項目, 弄壞什麼, 原文, 換成]
const M = [
  ["1 三層", "第二層直接放完整文字（不是四行短答）", "esc(cityPick(info.short[k]))", "esc(cityPick(info[k]))"],
  ["1 三層", "日照第二層短答超過 30 字", 'how: "評估通過後，和個管師選日照中心"', 'how: "評估通過後，和個管師選日照中心，並請日照中心安排時段、接送與餐點，之後每個月再確認一次"'],
  ["2 比較", "待辦又出現「加入比較」勾選", '<button type="button" class="link-btn" data-act="toggle" data-id="${s.id}" data-fk="rm-${s.id}">移除</button>', '<label class="cmp-check"><input type="checkbox" data-chg="cmp" data-id="${s.id}">加入比較</label><button type="button" class="link-btn" data-act="toggle" data-id="${s.id}" data-fk="rm-${s.id}">移除</button>'],
  ["2 三欄表", "三欄表日照數字手寫錯（108～200）", 'pay: () => "一天約 " + PAY.day', 'pay: () => "一天約 108～200 元"'],
  ["3 人數", "#fcount 放到下一題按鈕右側", '<span id="fcount-slot"></span><button type="button" class="btn fbtn" data-act="fnext" data-fk="fnext"${canNext ? "" : " disabled"}>${svgIcon(ICONS.sparkles)}<span>${state.edit ? "完成修改" : last ? "看結果" : "下一題"}</span></button></div>', '<button type="button" class="btn fbtn" data-act="fnext" data-fk="fnext"${canNext ? "" : " disabled"}>${svgIcon(ICONS.sparkles)}<span>${state.edit ? "完成修改" : last ? "看結果" : "下一題"}</span></button><span id="fcount-slot"></span></div>'],
  ["4 步驟順序", "65 歲以上時仍把確診排在前面", 'const ltcFirst = state.ans.dx === "suspect"', 'const ltcFirst = false && state.ans.dx === "suspect"'],
  ["5 不能申請", "不能申請的卡片仍有加入待辦", "return !!((day && rankServices(day).blocked[s.id]) || (s.id === \"special_allowance\" && allowanceBlocked()));", "return false;"],
  ["6 綠色提示", "有外籍看護也能用的提示不出現", 'effDay() === "helper" && info && info.foreignOk', 'false && info && info.foreignOk'],
  ["7 未回答", "跳過的題目不進摘要", 'if (SKIP_Q[q] && a[q] !== undefined) out.push([q, SKIP_Q[q] + "：未回答", true]); return;', "return;"],
  ["8 手機主要行動", "主要行動放到回答摘要後面", '<section class="quick" id="quick-act" aria-label="主要行動" hidden></section>\n    <div class="summary" id="summary" hidden></div>', '<div class="summary" id="summary" hidden></div>\n    <section class="quick" id="quick-act" aria-label="主要行動" hidden></section>'],
  ["9 傳給家人", "不管有沒有系統分享，都只複製", 'const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";', "const canShare = () => false;"],
  ["10 題數", "表單又顯示 n/m", '<span class="fpill" id="fprog">${FORM_LENGTH}</span>', '<span class="fpill" id="fprog">${n}/${m}</span>'],
  ["11 網址", "辦理步驟又顯示完整網址", '${esc(URL_LABEL[l.k] || "查看官方說明")}</a>', "${esc(l.url)}</a>"],
];

let allCaught = true;
M.forEach(([item, what, from, to], i) => {
  const n = src.split(from).length - 1;
  if (n !== 1) { console.log(`#${i + 1} ${item}：${what} → 原文找到 ${n} 處（應為 1），這項沒有跑`); allCaught = false; return; }
  const file = path.join(out, `broken_${String(i + 1).padStart(2, "0")}.html`);
  fs.writeFileSync(file, src.replace(from, () => to));
  const r = spawnSync(process.execPath, [path.join(here, "check_ux_1108.mjs")], { env: { ...process.env, HTML_FILE: file }, encoding: "utf8" });
  const lines = (r.stdout || "").split("\n");
  const fails = lines.filter((l) => l.startsWith("FAIL ")).length;
  const crashed = r.status !== 0 && fails === 0;
  console.log(`#${i + 1} ${item}：${what} → FAIL ${fails} 條${crashed ? "（執行中斷）" : ""}：${lines.filter((l) => l.startsWith("FAIL ")).map((l) => l.slice(5, 12)).join("、")}`);
  if (!fails && !crashed) allCaught = false;
});
console.log(allCaught ? "ALL CAUGHT" : "SOME NOT CAUGHT");
process.exit(allCaught ? 0 : 1);
