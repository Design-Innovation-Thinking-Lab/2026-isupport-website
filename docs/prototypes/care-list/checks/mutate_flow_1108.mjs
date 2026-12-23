// 不是檢查。對 index.html 做 12 種故意弄壞的副本，確認 check_flow_1108、check_flow_exhaustive_1108、check_flow_rules_1108 至少一支有 FAIL。
// 用法：node mutate_flow_1108.mjs <放副本的資料夾>（跑約 3 分鐘）。每種弄壞都沒被抓到就印 MISSED 並以失敗結束。
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { file } from "./lib.mjs";

const out = process.argv[2];
if (!out) { console.log("用法：node mutate_flow_1108.mjs <資料夾>"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const src = fs.readFileSync(file, "utf8");
const M = [
  ["住院中改落到第 7 列", 'if (a.inpatient === "yes") return 6;', 'if (a.inpatient === "yes") return 7;'],
  ["已確診需要幫忙改落到第 9 列", 'if (dx === "confirmed") return 8;', 'if (dx === "confirmed") return 9;'],
  ["身分都不是且沒有懷疑改落到第 10 列", 'return dx === "none" ? 11 : 10;', "return 10;"],
  ["住院題多了跳過鈕", 'title: "長輩現在住院中嗎？", noSkip: true,', 'title: "長輩現在住院中嗎？",'],
  ["已確診也問長輩條件", 'if (a.inpatient === "no" && (a.life === "most" || a.life === "some") && a.dx !== "confirmed") q.push("elder");', 'if (a.inpatient === "no" && (a.life === "most" || a.life === "some")) q.push("elder");'],
  ["第 10 列不加問行政區", "[3, 4, 10].includes(resolveResult(a))", "[3, 4].includes(resolveResult(a))"],
  ["沒有懷疑失智也出現走失選答", 'dx !== undefined && dx !== "none"; }', "dx !== undefined; }"],
  ["第二層預設展開", '<details class="fold layer2" id="layer2" data-okey="layer2"${openAttr("layer2")}>', '<details class="fold layer2" id="layer2" data-okey="layer2" open>'],
  ["第 1 題跳過沒有查詢進度提醒", 'M.unsureNote = stageNorm(A) === "unsure" && n >= 3', 'M.unsureNote = A.stage === "unsure" && n >= 3'],
  /* 2026-11-08 研究者決定保留「長照等級」原詞、出現時附說明，所以弄壞的方式改成拿掉說明 */
  ["第一層出現長照等級卻沒有說明", "(GRADE_RE.test([M.lead, M.applied", "(false && GRADE_RE.test([M.lead, M.applied"],
  ["新北據點名單句被拿掉", "撥 1966 或共照中心詢問附近據點。", "請自行查詢。"],
  ["第 2 列臺北說明句拿掉 24 小時", '"已提出申請。臺北市一般案件，照管專員會在 24 小時內來電。"', '"已提出申請。"'],
];
const files = ["check_flow_1108.mjs", "check_flow_exhaustive_1108.mjs", "check_flow_rules_1108.mjs"];
let missed = 0;
for (const [name, a, b] of M) {
  if (src.split(a).length !== 2) { console.log("PATCH-FAIL " + name + "（原文命中 " + (src.split(a).length - 1) + " 次）"); missed++; continue; }
  const f = out + "/mut_" + M.findIndex((x) => x[0] === name) + ".html";
  fs.writeFileSync(f, src.replace(a, b));
  let fails = 0; const detail = [];
  for (const c of files) {
    const r = spawnSync("node", [fileURLToPath(new URL("./" + c, import.meta.url))], { env: { ...process.env, HTML_FILE: f }, encoding: "utf8" });
    const n = (r.stdout.match(/^FAIL /gm) || []).length, crashed = r.status !== 0 && !/FAILS/.test(r.stdout);
    if (r.status === null || /Cannot find module|ERR_MODULE_NOT_FOUND/.test(r.stderr)) { console.log("HARNESS-ERROR " + c + "：" + r.stderr.slice(0, 200)); process.exit(3); }
    fails += n + (crashed ? 1 : 0);
    detail.push(c.replace("check_flow_", "").replace("_1108.mjs", "") + "=" + n + (crashed ? "+當掉" : ""));
  }
  console.log((fails ? "CAUGHT " : "MISSED ") + name + "  （FAIL " + fails + " 項：" + detail.join("，") + "）");
  if (!fails) missed++;
}
console.log(missed ? "MISSED " + missed : "ALL CAUGHT");
process.exit(missed ? 1 : 0);
