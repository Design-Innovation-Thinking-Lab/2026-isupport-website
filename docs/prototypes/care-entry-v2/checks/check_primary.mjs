// 檢查 1：每個畫面恰好一個 .primary（主要動作）。
// 從首頁開始，沿著所有導覽按鈕走遍能到的畫面（沒選縣市、選臺北、選新北各走一遍），每個畫面都數 .primary。
// 另外把每個畫面裡的展開、選縣市等狀態變化也各數一次。判斷題與結果頁、分享頁的狀態由 check_flow／check_error 等檢查逐步數。
import { boot, ok, finish, onePrimary } from "./lib.mjs";

const NAV = '[data-go], [data-act="start-flow"], [data-act="share-open"], [data-act="browse"], [data-act="to-g1-ltc"]';
const navEls = (b) => [...b.d.querySelectorAll("#screen .screen " + NAV.split(", ").join(", #screen .screen "))].filter((e) => !e.disabled);

/* city：先在 G1 選好縣市再回首頁，之後各頁沿用 */
function open(city, path) {
  const b = boot();
  if (city) { b.go("G1"); b.place(city); b.act("home"); }
  for (const i of path) navEls(b)[i].click();
  return b;
}
for (const city of ["", "taipei", "newtaipei"]) {
  const seen = new Set(), queue = [[]], keys = [];
  while (queue.length) {
    const path = queue.shift();
    const b = open(city, path);
    const key = b.key();
    if (seen.has(key)) continue;
    seen.add(key); keys.push(key);
    ok(`[縣市 ${city || "未選"}] ${key}：恰好一個 .primary，沒有程式錯誤`, b.primaries().length === 1 && b.errors.length === 0, "primary " + b.primaries().length + " " + b.errors.join("|"));
    navEls(b).forEach((_, i) => queue.push([...path, i]));
  }
  ok(`[縣市 ${city || "未選"}] 走遍的畫面數合理（至少 22 個）`, seen.size >= 22, "共 " + seen.size + " 個：" + keys.join(" "));
}

/* 同一個畫面裡的狀態變化 */
{
  const b = boot();
  b.go("G1"); onePrimary(b, "G1 未選縣市");
  b.act("toggle", { key: "g1-ltc" }); onePrimary(b, "G1 展開長照細節");
  b.place("other"); onePrimary(b, "G1 選其他縣市");
  b.place("taipei"); onePrimary(b, "G1 選臺北");
  b.act("back"); b.go("G2"); onePrimary(b, "G2");
  b.act("toggle", { key: "g2-ask" }); onePrimary(b, "G2 展開怎麼開口");
  b.act("back");
}
{
  const b = boot();
  b.go("G4"); b.act("toggle", { key: "g4-calc" }); onePrimary(b, "G4 展開補助試算");
  b.place("newtaipei"); onePrimary(b, "G4 選新北");
  for (const k of ["g4-allowance", "g4-cert", "g4-aids-ltc", "g4-aids-dis"]) { b.act("toggle", { key: k }); }
  onePrimary(b, "G4 展開所有資源");
  b.place("other"); onePrimary(b, "G4 選其他縣市");
}
{
  const b = boot();
  b.go("G5"); onePrimary(b, "G5 未選縣市");
  for (const c of ["taipei", "newtaipei", "other"]) { b.place(c); onePrimary(b, "G5 選 " + c); }
  b.place("taipei"); b.act("toggle", { key: "g5-gps" }); onePrimary(b, "G5 臺北展開衛星定位");
}
{
  const b = boot();
  b.go("directory"); onePrimary(b, "資源目錄");
  b.select("dir-topic", "預防走失"); b.act("dir-apply"); onePrimary(b, "資源目錄套用篩選");
  b.place("taipei"); b.select("dir-chan", "onsite"); b.act("dir-apply"); onePrimary(b, "資源目錄臺北＋現場");
}
finish();
