// 內容來源：index.html 裡標著 COPY_BEGIN／COPY_END 的區塊，必須和 care-list/index.html 同一行段逐字相同。
// care-list 之後有改動時這支會失敗，提醒要把 v2 重新同步（重新複製該行段）。
import fs from "node:fs";
import { html, ok, finish, CARE_LIST } from "./lib.mjs";

const cl = fs.readFileSync(CARE_LIST, "utf8").split(/\r?\n/);
const blocks = [...html.matchAll(/\/\*COPY_BEGIN care-list L(\d+)-L(\d+) (.+?)\*\/\n([\s\S]*?)\n\/\*COPY_END L\1-L\2\*\//g)];
ok("找到 15 段複製自 care-list 的區塊", blocks.length === 15, "實際 " + blocks.length);
for (const [, a, b, note, body] of blocks) {
  const want = cl.slice(+a - 1, +b).join("\n");
  ok(`L${a}-L${b}（${note}）與 care-list 逐字相同`, body.replace(/\r/g, "") === want.replace(/\r/g, ""));
}
/* 關鍵函式與資料一定在複製區塊裡 */
const inBlocks = blocks.map((m) => m[4]).join("\n");
for (const k of ["function resolveResult", "function seqFor", "function resultModel", "const QS =", "const SVCS =", "const UNITS =", "const LTC_RATES", "function nextStepsText", "function nearUnits"])
  ok(`${k} 來自複製區塊`, inBlocks.includes(k));
/* 版面程式（區塊以外）不再定義這些，避免自己改寫判斷邏輯 */
const own = html.slice(html.indexOf("以下是 v2 原型自己的程式"));
ok("v2 自己的程式沒有重寫 resolveResult／seqFor／resultModel", !/function (resolveResult|seqFor|resultModel)\b/.test(own));
finish();
