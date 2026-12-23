// 檢查 4-2：loading 狀態。G3 查詢附近共照中心時，先出現「查詢中」，查完才列出 1～3 家。
import { boot, ok, finish, onePrimary, sleep } from "./lib.mjs";

/* 查詢要很久（把延遲設很長），停在查詢中的畫面檢查 */
{
  const b = boot({ pre: (w) => { w.QUERY_DELAY_MS = 600000; } });
  b.go("G3");
  const q0 = b.find("[data-act='query']");
  ok("還沒選行政區：查詢按鈕停用，並寫明要選縣市和行政區", !!q0 && q0.disabled && b.text().includes("選了縣市和行政區才能查詢"));
  onePrimary(b, "G3 查詢前（未選）");
  b.place("taipei", "大安區");
  ok("選了縣市和行政區：查詢按鈕可以按", !b.find("[data-act='query']").disabled);
  onePrimary(b, "G3 查詢前（已選）");
  b.act("query");
  ok("按下查詢：出現「查詢中」", !!b.$("near-loading") && b.$("near-loading").textContent.includes("查詢中"));
  ok("查詢中：還沒有共照中心名單", !b.$("near-cc"));
  const p = b.primaries()[0];
  ok("查詢中：主要動作是停用的「查詢中」按鈕，不能重複送出", p.disabled && p.textContent.trim() === "查詢中" && p.getAttribute("aria-busy") === "true");
  ok("查詢中：畫面有 role=status，讀屏軟體會唸出", b.$("near-loading").getAttribute("role") === "status");
  onePrimary(b, "G3 查詢中");
  b.place("taipei", "中山區");
  ok("查詢中改選行政區：回到可以重新查詢的狀態，不會卡在查詢中", !b.$("near-loading") && !!b.find("[data-act='query']") && !b.find("[data-act='query']").disabled);
}

/* 查詢很快完成：loading → 名單 */
{
  const b = boot({ pre: (w) => { w.QUERY_DELAY_MS = 30; } });
  b.go("G3"); b.place("taipei", "大安區"); b.act("query");
  ok("快速查詢：按下後立刻是查詢中", !!b.$("near-loading"));
  await sleep(150);
  const n = b.d.querySelectorAll("#near-cc li").length;
  ok("查完：查詢中消失，列出 1～3 家共照中心", !b.$("near-loading") && n >= 1 && n <= 3, "家數 " + n);
  const call = b.$("g3-call");
  ok("查完：主要動作是「打給共照中心」，撥第一家的電話", !!call && call.textContent.trim() === "打給共照中心" && /^tel:\d/.test(call.getAttribute("href")));
  const u = b.d.querySelectorAll("#near-unit li").length;
  ok("查完：據點一併列出（1～3 家），不必先回答有沒有確診", u >= 1 && u <= 3, "家數 " + u);
  onePrimary(b, "G3 查完");
  b.place("taipei", "士林區");
  ok("查完之後改選行政區：名單清掉，要重新查詢", !b.$("near-cc") && !!b.find("[data-act='query']"));
  ok("沒有程式錯誤", b.errors.length === 0, b.errors.join("|"));
}
finish();
