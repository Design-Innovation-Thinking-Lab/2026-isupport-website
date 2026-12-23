// 不是檢查：故意弄壞 index.html 的副本，確認對應的檢查會失敗（FAIL 才算這支通過）。
// 用法：node mutate.mjs <放副本的資料夾>   （資料夾要先存在，約 3～4 分鐘）
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { html } from "./lib.mjs";

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) { console.error("用法：node mutate.mjs <已存在的資料夾>"); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url));

/* [說明, 原文, 換成, 應該失敗的檢查們] */
const MUTS = [
  ["首頁多加一個 .primary（V2 照顧指南連結）", '<a class="btn secondary" href="#v2-guide"', '<a class="btn secondary primary" href="#v2-guide"', ["check_primary"]],
  ["G4 的主要動作改成次要樣式（整頁沒有 .primary）", 'toggleBtn("g4-calc", "查看補助試算", "primary")', 'toggleBtn("g4-calc", "查看補助試算", "secondary")', ["check_primary"]],
  ["首頁拿掉 G3 的目標", '${goal("G1")}${goal("G2")}${goal("G3")}', '${goal("G1")}${goal("G2")}', ["check_reach"]],
  ["結果主標題改一個字（第 1 列）", 'M.title = "直接聯絡你的個管師";', 'M.title = "直接聯絡你的個管員";', ["check_flow", "check_copied"]],
  ["結果判定改錯（已申請在等評估落到第 3 列）", 'if (stage === "waiting") return 2;', 'if (stage === "waiting") return 3;', ["check_flow", "check_copied"]],
  ["補答後不提示「結果已依新答案更新」", "結果已依新答案更新</p>", "結果已更新</p>", ["check_update"]],
  ["雙北以外的提示改掉字", 'const COMMON_ERR = "目前只收錄臺北市與新北市";', 'const COMMON_ERR = "目前只收錄臺北市";', ["check_empty"]],
  ["查詢中的提示拿掉", 'role="status">查詢中…</p>', 'role="status"></p>', ["check_loading"]],
  ["複製失敗時不顯示文字框", "if (ok) done(); else manual();", "done();", ["check_error"]],
  ["判斷題拿掉「上一題」", '${actBtn("prev", "上一題", "secondary", fk("prev"))}', "", ["check_back"]],
  ["分享預設就附上回答", "if (state.share.withAnswers && i >= 0) {", "if (i >= 0) {", ["check_review_fixes"]],
  ["首頁進入的返回文字改掉", '"回到照顧資源首頁"', '"回到首頁"', ["check_review_fixes", "check_flow"]],
  ["外部連結不標示「會開新分頁離開本站」", 'const EXT_NOTE = "會開新分頁離開本站";', 'const EXT_NOTE = "另開";', ["check_review_fixes"]],
  ["G3 只列共照中心、不列據點", 'nearBlock("unit") +\n', '"" +\n', ["check_review_fixes"]],
  ["樣式表出現彩色", ".hint, .cite, .meta { color: #444;", ".hint, .cite, .meta { color: #cc0000;", ["check_gray"]],
  ["樣式表加陰影", ".card { border:", ".card { box-shadow: 0 1px 2px #888; border:", ["check_gray"]],
];

let bad = 0;
const run = (name, file) => spawnSync(process.execPath, [path.join(here, name + ".mjs")], { env: { ...process.env, HTML_FILE: file }, encoding: "utf8" });
const base = path.join(dir, "baseline.html");
fs.writeFileSync(base, html, "utf8");
const b0 = ["check_primary", "check_copied", "check_gray", "check_review_fixes"].map((n) => run(n, base).status);
console.log((b0.every((s) => s === 0) ? "PASS" : "FAIL") + " 沒弄壞的副本，檢查全過（基準）");
if (!b0.every((s) => s === 0)) bad++;

MUTS.forEach(([name, from, to, checks], i) => {
  const n = html.split(from).length - 1;
  if (n < 1) { console.log(`FAIL [${i + 1}] ${name}：找不到要弄壞的原文（改法沒命中，這一項無效）`); bad++; return; }
  const file = path.join(dir, `mut${String(i + 1).padStart(2, "0")}.html`);
  fs.writeFileSync(file, html.replace(from, () => to), "utf8");
  const res = checks.map((c) => [c, run(c, file).status]);
  const caught = res.filter(([, s]) => s !== 0).map(([c]) => c);
  const okk = caught.length > 0;
  if (!okk) bad++;
  console.log(`${okk ? "PASS" : "FAIL"} [${i + 1}] ${name}：${okk ? "被抓到（" + caught.join("、") + "）" : "沒有任何檢查失敗"}`);
});
console.log(bad ? `FAILS ${bad}` : "ALL PASS");
process.exit(bad ? 1 : 0);
