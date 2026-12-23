import { describe, expect, it } from "vitest";
import { sourceUrls, sourceLabels } from "@/components/care/SourceNote";
import { DX_UNITS_NOTE } from "./guide-diagnosis";
import { GUIDE_PAGES } from "./guide-pages";
import { itemUrls } from "./guides";
import { CITY_ORDER, SERVICES } from "./services";
import { SOURCE_TITLES, sourceTitle } from "./source-titles";

// 出處連結的文字要是「機關｜頁面標題」（研究者 2026-11-15：只寫網站名稱看起來像連到首頁）。
// 畫面上會出現的出處網址，每一個都要在 source-titles.ts 登記標題。

/** 畫面上「資料來源」會列出的所有網址：說明卡的出處，加上服務項目的 src 與逐欄出處。 */
function shownUrls(): string[] {
  const set = new Set<string>();
  for (const sections of Object.values(GUIDE_PAGES)) for (const s of sections) for (const i of s.items) itemUrls(i).forEach((u) => set.add(u));
  for (const sv of SERVICES) for (const city of CITY_ORDER) sourceUrls(sv.id, city, sv.city[city]?.src).forEach((u) => set.add(u));
  // 確認失智頁共照中心名單標題下那一句的出處（2026-11-18 追溯表第 1 項）
  DX_UNITS_NOTE.cite.forEach((c) => set.add(c.url));
  return [...set];
}

describe("出處連結的文字", () => {
  it("畫面上的每個出處網址都登記了頁面標題", () => {
    const urls = shownUrls();
    expect(urls.length).toBeGreaterThan(50);
    expect(urls.filter((u) => !sourceTitle(u))).toEqual([]);
  });

  it("標題都寫成「機關｜頁面標題」", () => {
    expect(Object.values(SOURCE_TITLES).filter((t) => !/^[^｜]+｜.+/.test(t))).toEqual([]);
  });

  it("有標題就用標題；沒登記的網址退回網站名稱；同樣的文字第二次起加編號", () => {
    const hotline = "https://www.mohw.gov.tw/fp-23-135-1.html";
    expect(sourceLabels([hotline])).toEqual([SOURCE_TITLES[hotline]]);
    expect(sourceLabels(["https://www.mohw.gov.tw/not-registered.html", "https://www.mohw.gov.tw/also-not.html"])).toEqual(["衛生福利部", "衛生福利部 2"]);
    const fee = Object.entries(SOURCE_TITLES).filter(([, t]) => t === "外國人勞動權益網｜雇主繳納就業安定費注意事項").map(([u]) => u);
    expect(fee.length).toBeGreaterThan(1);
    expect(sourceLabels(fee.slice(0, 2))).toEqual(["外國人勞動權益網｜雇主繳納就業安定費注意事項", "外國人勞動權益網｜雇主繳納就業安定費注意事項 2"]);
  });
});
