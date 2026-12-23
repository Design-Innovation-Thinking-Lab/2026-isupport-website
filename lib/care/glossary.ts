// 括號白話：專有名詞第一次出現時加上的解釋。逐字複製自 docs/prototypes/care-entry-v2/index.html。
/* 專有名詞第一次出現時加括號白話（研究者 2026-11-08：保留官方說法，打電話時會聽到；看不懂的人當場有解釋）。
   標題、按鈕、連結、資料來源不加，從下一個出現的地方加；原本就接著括號的（例如「急性後期整合照護（PAC）」）不再加。 */
export const GLOSS: readonly (readonly [string, string])[] = [
  ["照管專員", "政府長照中心派來評估的人"],
  ["個管師", "幫你排照顧計畫、聯絡服務的人"],
  ["共照中心", "多在醫院裡，協助失智確診與照顧諮詢"],
  ["據點", "社區裡的失智課程與活動場所"],
  ["出院準備小組", "醫院裡安排出院後照顧的人員"],
  ["PAC", "出院後短期的加強復健照護"],
];
const glossed = (s: string, i: number, t: string) => s[i - 1] === "（" || s[i + t.length] === "（";
/* 插入括號；原文詞後面接半形空格（例如「PAC 收案對象」）時拿掉空格 */
const glossAt = (s: string, i: number, t: string, g: string) => s.slice(0, i + t.length) + "（" + g + "）" + s.slice(i + t.length).replace(/^ /, "");
/**
 * 整頁只在每個專有名詞第一次出現的地方加括號白話（原型的 glossDom 做的事）。
 * done 是這一頁已經處理過的名詞，由呼叫端在整頁共用；標題、按鈕、連結不呼叫這個函式。
 */
export function glossOnce(s: string, done: Set<string>): string {
  for (const [t, g] of GLOSS) {
    if (done.has(t)) continue;
    const i = s.indexOf(t);
    if (i < 0) continue;
    done.add(t);
    if (!glossed(s, i, t)) s = glossAt(s, i, t, g);
  }
  return s;
}

/** 把文字裡每個專有名詞第一次出現的地方加上括號白話；原本就接著括號的不再加。 */
export function glossText(s: string): string {
  for (const [t, g] of GLOSS) {
    const i = s.indexOf(t);
    if (i >= 0 && !glossed(s, i, t)) s = glossAt(s, i, t, g);
  }
  return s;
}
