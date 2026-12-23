// 不是檢查。對 index.html 與快照資料夾做故意弄壞的副本，確認 check_sources_1108.mjs 每一種都 FAIL。
// 用法：node mutate_sources_1108.mjs <放副本的資料夾>（跑約 1 分鐘）。有任何一種沒被抓到就印 MISSED 並以失敗結束。
// 路徑用 fileURLToPath 轉換（路徑含中文，直接用 URL.pathname 會變成 %E7... 找不到檔案，每種都會因「當掉」假裝被抓到）。
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { file } from "./lib.mjs";

const out = process.argv[2];
if (!out) { console.log("用法：node mutate_sources_1108.mjs <資料夾>"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const src = fs.readFileSync(file, "utf8");
const checkFile = fileURLToPath(new URL("./check_sources_1108.mjs", import.meta.url));
const srcDir = fileURLToPath(new URL("./fixtures/sources/", import.meta.url));

// 文字取代：[名稱, 原文, 新文]
const TEXT = [
  ["臺北手鍊：改一個電話數字（協尋電話 0800-056789 → 0800-056788）", 'n: "0800-056789", tel: "0800056789"', 'n: "0800-056788", tel: "0800056789"'],
  ["臺北手鍊：改一個電話數字（聯盟 02-2597-1700 → 02-2597-1701，連結一併改）", 'n: "02-2597-1700", tel: "0225971700"', 'n: "02-2597-1701", tel: "0225971701"'],
  ["臺北手鍊：把「A、B 或 C」的選項拆成兩項", '"身心障礙證明（手冊）、醫師診斷證明書或失蹤查尋人口登記聯單", "申請書"', '"身心障礙證明（手冊）", "醫師診斷證明書或失蹤查尋人口登記聯單", "申請書"'],
  ["臺北手鍊：把「A、B 或 C」拆成「A」「B、C」（官方三選一變成兩項）", '"身心障礙證明（手冊）、醫師診斷證明書或失蹤查尋人口登記聯單", "申請書"', '"身心障礙證明（手冊）、醫師診斷證明書", "失蹤查尋人口登記聯單", "申請書"'],
  ["臺北手鍊：費用金額改一個數字（每年 500 → 600）", "250 元與每年 500 元檔案管理費", "250 元與每年 600 元檔案管理費"],
  ["臺北手鍊：現場發放地點的電話改一個數字", "北投老服中心 02-2893-0572", "北投老服中心 02-2893-0573"],
  ["新北手鍊：電話分機改一個數字（3619 → 3618）", 'n: "(02)29603456 轉 3619", tel: "0229603456,3619"', 'n: "(02)29603456 轉 3618", tel: "0229603456,3619"'],
  ["新北交通：預約日數改一個數字（3 至 14 日 → 3 至 15 日）", "預約前先讀「新北市特約交通使用須知」，乘車前 3 至 14 日預約", "預約前先讀「新北市特約交通使用須知」，乘車前 3 至 15 日預約"],
  ["臺北特別照顧津貼：金額改一個數字（5,000 → 6,000）", 'what: "每月 5,000 元；核准後', 'what: "每月 6,000 元；核准後'],
  ["臺北手鍊：申請書 ODT 網址改一個字", "relfile/17944/8050314/3fdf54b0-42c9-4e43-b07a-0d52a8c4e066.odt", "relfile/17944/8050314/3fdf54b0-42c9-4e43-b07a-0d52a8c4e067.odt"],
  ["臺北手鍊：引文改一個字（找不到的引文）", "請備妥應備文件後郵寄或親洽中華民國老人福利推動聯盟", "請備妥應備文件後郵寄或親洽中華民國老人福利聯盟"],
];
// 函式取代：[名稱, 函式]
const FN = [
  ["臺北手鍊：刪掉費用的來源（cite 少一段）", (t) => t.replace(/^ {6}\["fee", "tpBrSw",.*\n/m, "")],
  ["臺北手鍊：刪掉失智網那一段來源（0800 協尋電話、回郵、三位聯絡人都失去出處）", (t) => t.replace(/^ {6}\["[a-z ]+", "tpBrDm",.*\n/gm, "")],
  ["新北手鍊：刪掉一段 cite（官方原文那一句）", (t) => t.replace(/^ {6}\["what fee", "ntBr",.*\n/m, "")],
];
let missed = 0;
function run(name, htmlFile, env = {}) {
  const r = spawnSync("node", [checkFile], { env: { ...process.env, HTML_FILE: htmlFile, ...env }, encoding: "utf8" });
  if (r.status === null || /Cannot find module|ERR_MODULE_NOT_FOUND/.test(r.stderr)) { console.log("HARNESS-ERROR " + name + "：" + r.stderr.slice(0, 200)); process.exit(3); }
  const fails = (r.stdout.match(/^FAIL /gm) || []).length;
  console.log((fails ? "CAUGHT " : "MISSED ") + name + "  （FAIL " + fails + " 項）");
  if (!fails) missed++;
}
let i = 0;
for (const [name, a, b] of TEXT) {
  if (src.split(a).length !== 2) { console.log("PATCH-FAIL " + name + "（原文命中 " + (src.split(a).length - 1) + " 次）"); missed++; continue; }
  const f = out + "/mut_s" + i++ + ".html";
  fs.writeFileSync(f, src.replace(a, b));
  run(name, f);
}
for (const [name, fn] of FN) {
  const t = fn(src);
  if (t === src) { console.log("PATCH-FAIL " + name + "（沒有改到）"); missed++; continue; }
  const f = out + "/mut_s" + i++ + ".html";
  fs.writeFileSync(f, t);
  run(name, f);
}
// 快照：刪掉一份、把內容換掉一個字
{
  const d = out + "/sources_missing";
  fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(srcDir)) if (f !== "tp_bracelet_dementia.txt") fs.copyFileSync(srcDir + f, d + "/" + f);
  run("快照資料夾少了臺北失智網手鍊頁（來源刪掉）", file, { SOURCES_DIR: d + "/" });
}
{
  const d = out + "/sources_changed";
  fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(srcDir)) fs.copyFileSync(srcDir + f, d + "/" + f);
  const p = d + "/tp_bracelet_dosw.txt", t = fs.readFileSync(p, "utf8");
  if (!t.includes("檔案管理費每年500元")) { console.log("PATCH-FAIL 快照沒有「檔案管理費每年500元」"); missed++; }
  else { fs.writeFileSync(p, t.replace("檔案管理費每年500元", "檔案管理費每年600元")); run("官方頁面改了費用（快照裡 500 → 600，畫面沒跟著改）", file, { SOURCES_DIR: d + "/" }); }
}
console.log(missed ? "MISSED " + missed : "ALL CAUGHT");
process.exit(missed ? 1 : 0);
