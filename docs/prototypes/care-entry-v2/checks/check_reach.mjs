// 檢查 2：breadboard v2 第一、二節列出的地點都走得到（從首頁用點擊到達）。
// 做法：讀 breadboard 的「### 地點」標題與每個目標頁的項目，和下面的對照表比；表裡每一項都要從首頁點得到，
// breadboard 多了表裡沒有的地點或項目，這支檢查會失敗，提醒要補原型。
import fs from "node:fs";
import { boot, ok, finish, BREADBOARD, sleep } from "./lib.mjs";

const md = fs.readFileSync(BREADBOARD, "utf8");
const sec = (from, to) => md.slice(md.indexOf(from), md.indexOf(to));
const s12 = sec("## 一、首頁", "## 三、判斷");

/* 1. 地點標題 */
const headings = [...s12.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
const PLACES = {
  "首頁：現在最想先解決什麼？": (b) => b.screen() === "home",
  "目標頁 G1：找人來照顧長輩": (b) => { b.go("G1"); return b.screen() === "G1"; },
  "目標頁 G2：長輩住院中，出院後怎麼辦": (b) => { b.go("G2"); return b.screen() === "G2"; },
  "目標頁 G3：確認是不是失智": (b) => { b.go("G3"); return b.screen() === "G3"; },
  "目標頁 G4：錢與補助": (b) => { b.go("G4"); return b.screen() === "G4"; },
  "目標頁 G5：怕長輩走失": (b) => { b.go("G5"); return b.screen() === "G5"; },
};
ok("breadboard 第一、二節的地點標題都在對照表裡（沒有漏掉的新地點）", headings.every((h) => h in PLACES), headings.filter((h) => !(h in PLACES)).join(" / "));
ok("對照表的每個地點 breadboard 都還有", Object.keys(PLACES).every((h) => headings.includes(h)), Object.keys(PLACES).filter((h) => !headings.includes(h)).join(" / "));
for (const h of headings) if (PLACES[h]) ok(`地點「${h}」：從首頁點得到`, PLACES[h](boot()));

/* 2. 首頁：每個目標底下列出它包含的資源名稱 */
{
  const b = boot();
  const lines = s12.slice(0, s12.indexOf("## 二、目標頁")).split("\n").filter((l) => /^- .+（.+）→/.test(l));
  ok("首頁有 6 條「目標（資源…）→」", lines.length === 6, "實際 " + lines.length);
  for (const l of lines) {
    const [, goal, inside] = l.match(/^- (.+?)（(.+?)）→/);
    const li = [...b.d.querySelectorAll("#screen li[data-goal]")].find((e) => e.querySelector("h2").textContent.trim() === goal);
    ok(`首頁目標「${goal}」存在`, !!li);
    if (li) ok(`首頁目標「${goal}」底下列出：${inside}`, inside.split("、").every((r) => [...li.querySelectorAll(".includes li")].some((x) => x.textContent.trim().startsWith(r))));
  }
  const unsure = [...b.d.querySelectorAll("#screen li[data-goal]")].find((e) => e.querySelector("h2").textContent.trim() === "不確定從哪裡開始");
  ok("首頁有「不確定從哪裡開始」→ 判斷題 1", !!unsure && (unsure.querySelector("[data-act='start-flow']").click(), b.screen() === "q" && b.state().step === "stage"));
  const c = boot();
  const guide = c.$("to-v2-guide");
  ok("首頁有「學怎麼照顧」→ 外部 V2 照顧指南（#v2-guide，標示前往 V2 照顧指南）", guide.getAttribute("href") === "#v2-guide" && guide.textContent.trim() === "前往 V2 照顧指南");
  const ap = [...c.d.querySelectorAll("#apply-line a")];
  ok("首頁有「直接線上申請」→ 臺北／新北線上申請", ap.length === 2 && ap[0].href.includes("ltc.health.gov.taipei") && ap[1].href.includes("service.ntpc.gov.tw"));
  c.go("directory");
  ok("首頁有「全部照顧資源」→ 資源目錄", c.screen() === "directory");
}

/* 3. 每個目標頁的項目：[breadboard 裡要出現的字, 從首頁走到的操作] */
const ITEMS = [
  ["三條路比較", (b) => { b.go("G1"); return ["ltc", "foreign", "residential"].every((r) => !!b.d.querySelector(`[data-route="${r}"]`)); }],
  ["先確認長照能不能申請、怎麼申請（主要動作）", (b) => { b.go("G1"); b.act("start-flow"); return b.key() === "q:stage"; }],
  ["已經決定要申請：直接線上申請", (b) => { b.go("G1"); return b.d.querySelectorAll("#g1-apply-line a").length === 2; }],
  ["長照這條：看細節", (b) => { b.go("G1"); b.act("toggle", { key: "g1-ltc" }); return !!b.$("x-g1-ltc"); }],
  ["外籍看護這條：看細節", (b) => { b.go("G1"); b.place("taipei"); b.act("toggle", { key: "g1-foreign" }); return !!b.$("x-g1-foreign"); }],
  ["住宿式機構這條：看細節", (b) => { b.go("G1"); b.place("taipei"); b.go("resource", "residential"); return b.key() === "resource:residential"; }],
  ["向病房護理站詢問出院準備（主要動作）", (b) => { b.go("G2"); b.act("toggle", { key: "g2-ask" }); return !!b.$("x-g2-ask") && b.$("x-g2-ask").textContent.includes("可以這樣開口"); }],
  ["出院後要人照顧", (b) => { b.go("G2"); return !!b.$("g2-after"); }],
  ["懷疑或不確定失智 → 目標頁 G3", (b) => { b.go("G2"); b.go("G3"); return b.screen() === "G3"; }],
  ["縣市與行政區 → 查詢中 →", (b) => { b.go("G3"); b.place("taipei", "大安區"); b.act("query"); return !!b.$("near-loading"); }],
  ["打給共照中心（主要動作）", () => true],
  ["日常開始需要人幫忙 → 目標頁 G1", (b) => { b.go("G3"); b.go("G1"); return b.screen() === "G1"; }],
  ["補助試算（主要動作）", (b) => { b.go("G4"); b.act("toggle", { key: "g4-calc" }); return !!b.$("x-g4-calc"); }],
  ["特別照顧津貼 → 同頁展開", (b) => { b.go("G4"); b.place("taipei"); b.act("toggle", { key: "g4-allowance" }); return !!b.$("x-g4-allowance"); }],
  ["身心障礙證明 → 同頁展開", (b) => { b.go("G4"); b.place("taipei"); b.act("toggle", { key: "g4-cert" }); return !!b.$("x-g4-cert"); }],
  ["輔具補助：長照輔具／身障輔具", (b) => { b.go("G4"); b.place("taipei"); b.act("toggle", { key: "g4-aids-ltc" }); b.act("toggle", { key: "g4-aids-dis" }); return !!b.$("x-g4-aids-ltc") && !!b.$("x-g4-aids-dis"); }],
  ["縣市 → 預防走失手鍊（主要動作）", (b) => { b.go("G5"); b.place("newtaipei"); const p = b.primaries()[0]; b.place("taipei"); return p.href.includes("service.ntpc.gov.tw") && b.primaries()[0].href.endsWith(".odt"); }],
  ["指紋捺印 → 同頁展開", (b) => { b.go("G5"); b.place("taipei"); b.act("toggle", { key: "g5-fp" }); return !!b.$("x-g5-fp"); }],
  ["〔臺北〕衛星定位器補助 → 同頁展開", (b) => { b.go("G5"); b.place("taipei"); b.act("toggle", { key: "g5-gps" }); return !!b.$("x-g5-gps"); }],
];
const goalPages = ["G1", "G2", "G3", "G4", "G5"];
for (const [snippet, fn] of ITEMS) {
  if (snippet.startsWith("打給共照中心")) {
    const b = boot({ pre: (w) => { w.QUERY_DELAY_MS = 10; } });
    b.go("G3"); b.place("taipei", "大安區"); b.act("query"); await sleep(80);
    ok(`項目「${snippet}」：從首頁點得到`, md.includes(snippet) && !!b.$("g3-call"));
    continue;
  }
  ok(`項目「${snippet}」：breadboard 裡有，從首頁點得到`, md.includes(snippet) && fn(boot()) === true);
}
{
  /* 每個目標頁都有「存下來給家人」→ 分享 */
  for (const g of goalPages) {
    const b = boot(); b.go(g); b.act("share-open");
    ok(`${g}：存下來給家人 → 分享頁`, b.screen() === "share");
  }
  /* 判斷 → 結果頁 → 分享 */
  const b = boot();
  b.act("start-flow"); b.opt("stage", "cm"); b.act("next");
  ok("判斷：不確定從哪裡開始 → 結果頁", b.screen() === "result");
  b.act("share-open");
  ok("結果頁 → 存下來給家人（分享）", b.screen() === "share" && b.text().includes("預覽"));
  /* 資源目錄 → 篩選 → 單項資源 */
  const d = boot();
  d.go("directory"); d.select("dir-topic", "預防走失"); d.act("dir-apply");
  ok("資源目錄 → 篩選 → 同頁清單", d.d.querySelectorAll("[data-res]").length === 3);
  d.place("taipei"); d.go("resource", "bracelet");
  ok("資源目錄 → 單項資源（每個欄位附官方出處，有「資料來源」）", d.key() === "resource:bracelet" && d.text().includes("資料來源") && d.d.querySelectorAll("#res-body a[href^='http']").length >= 2);
}
/* 找人手版暫不上線：原型裡不能有它的入口 */
ok("判斷：找人手版（暫不上線）在原型裡沒有入口", !/judge-hand|幫我判斷先走哪條/.test(fs.readFileSync(process.env.HTML_FILE || new URL("../index.html", import.meta.url), "utf8")));
finish();
