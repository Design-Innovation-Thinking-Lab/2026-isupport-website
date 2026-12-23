// 灰階低擬真與可讀性（靜態檢查樣式表；沒有開瀏覽器，360px 不橫向捲動靠樣式規則推斷）。
import { html, ok, finish } from "./lib.mjs";

const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "";
ok("找得到樣式表", css.length > 500);

/* 顏色：只有黑白灰（#rgb／#rrggbb 三個色版相同）；不用 rgb()、hsl()、顏色名稱 */
const hexes = [...css.matchAll(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g)].map((m) => m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]);
const gray = (h) => h.slice(0, 2).toLowerCase() === h.slice(2, 4).toLowerCase() && h.slice(2, 4).toLowerCase() === h.slice(4, 6).toLowerCase();
ok(`樣式表裡 ${hexes.length} 個色碼都是灰階`, hexes.length > 10 && hexes.every(gray), hexes.filter((h) => !gray(h)).join(" "));
ok("沒有 rgb()／hsl() 顏色", !/\b(rgb|rgba|hsl|hsla)\(/.test(css));
ok("沒有顏色名稱（red、blue 等）", !/:\s*(red|blue|green|orange|yellow|purple|pink|teal|navy|brown|crimson|gold)\b/i.test(css));
ok("沒有漸層、陰影、動畫、轉場、背景圖", !/gradient|box-shadow|text-shadow|drop-shadow|@keyframes|animation|transition|background-image|url\(/i.test(css));
ok("沒有插圖與圖示（img、svg、icon 字型）", !/<img|<svg|<symbol|icon-font|@font-face/i.test(html));
ok("字體是系統字體", /font:[^;]*system-ui/.test(css) && !/@import|fonts\.googleapis/.test(html));

/* 可讀性 */
ok("內文 16px、行高 1.7（在 1.5～1.8 之間）", /body\s*\{[^}]*font:\s*16px\/1\.7/.test(css));
ok("按鈕、選項、選單、連結型按鈕最小高度 44px", ["\\.btn", "\\.opt", "\\.field", "\\.chk"].every((c) => new RegExp(c + "\\s*\\{[^}]*min-height:\\s*44px").test(css)));
ok("輔助文字不小於 16px（沒有 font-size 小於 16px）", ![...css.matchAll(/font-size:\s*([\d.]+)(px|rem)/g)].some((m) => (m[2] === "px" ? +m[1] : +m[1] * 16) < 16));

/* 對比（WCAG 相對亮度） */
const lum = (h) => { const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [["一般內文", "111111", "ffffff", 7], ["主要按鈕", "ffffff", "111111", 7], ["輔助文字", "444444", "ffffff", 7], ["已選選項", "111111", "e6e6e6", 7],
  ["提示條", "111111", "e6e6e6", 7], ["預覽文字區", "111111", "f2f2f2", 7], ["停用的次要按鈕", "595959", "e6e6e6", 4.5], ["停用的主要按鈕", "ffffff", "595959", 4.5], ["輔助文字在灰底", "444444", "e6e6e6", 4.5]];
for (const [n, f, b, min] of PAIRS) ok(`對比 ${n}：${f} 對 ${b} 至少 ${min}:1`, cr(f, b) >= min, cr(f, b).toFixed(2) + ":1");

/* 手機寬度 360px：樣式規則 */
ok("長字串可以換行（overflow-wrap:anywhere），不會把版面撐寬", /body\s*\{[^}]*overflow-wrap:\s*anywhere/.test(css));
ok("版面用 box-sizing:border-box，按鈕與選單最大寬度不超過容器", /box-sizing:\s*border-box/.test(css) && /\.btn\s*\{[^}]*max-width:\s*100%/.test(css) && /\.field\s*\{[^}]*width:\s*100%/.test(css));
const widths = [...css.replace(/@media[^{]*\{/g, "{").matchAll(/(?<![-\w])(?:min-)?width:\s*(\d+)px/g)];
ok("沒有超過 320px 的固定寬度（媒體查詢以外的 width／min-width px 值）", !widths.some((m) => +m[1] > 320), widths.map((m) => m[0]).join(" "));
ok("三欄比較只在 880px 以上並排，窄版單欄堆疊", /\.compare\s*\{[^}]*grid-template-columns:\s*1fr/.test(css) && /@media \(min-width:\s*880px\)\s*\{\s*\.compare/.test(css));
ok("有 viewport 設定", /<meta name="viewport" content="width=device-width/.test(html));
ok("沒有表格版面（避免窄版橫向捲動）", !/<table/i.test(html.replace(/<script>[\s\S]*<\/script>/, "")) && !/<table/.test((html.match(/\/\* ===== 以下是 v2[\s\S]*/) || [""])[0]));
finish();
