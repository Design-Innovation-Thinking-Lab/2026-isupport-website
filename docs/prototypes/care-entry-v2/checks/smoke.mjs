// 冒煙測試：頁面載入沒有程式錯誤，首頁出現，從首頁點進每個目標頁。
import { boot, ok, finish, onePrimary } from "./lib.mjs";

const b = boot();
ok("載入沒有程式錯誤", b.errors.length === 0, b.errors.join(" | "));
ok("首頁標題是「現在最想先解決什麼？」", b.title() === "現在最想先解決什麼？" && b.screen() === "home");
onePrimary(b, "首頁");
for (const g of ["G1", "G2", "G3", "G4", "G5"]) {
  const c = boot();
  c.go(g);
  ok(`${g} 載入沒有錯誤`, c.errors.length === 0 && c.screen() === g, c.errors.join("|"));
  onePrimary(c, g);
}
finish();
