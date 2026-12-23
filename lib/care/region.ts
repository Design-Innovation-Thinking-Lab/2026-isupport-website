// 地區（縣市、行政區）與「其他縣市」的處理。
// 文字資料只收錄臺北市與新北市；選「其他縣市」照樣給結果，但雙北專屬的連結與單位不顯示，改撥 1966。
// 這個檔案只放網站頁面層的規則，沒有新增任何要給照顧者讀的長句：說明句取自 getResult(id, "taipei") 的共通部分。
import { getResult } from "./results";
import { CITY, TEL_BACKUP } from "./services";
import type { CityCode, ResolvedResult, ResultCta, ResultId, Text } from "./types";

export type CityChoice = CityCode | "other";

export const OTHER_LABEL = "其他縣市";
export const CITY_CHOICES: ReadonlyArray<{ value: CityChoice; label: string }> = [
  { value: "taipei", label: CITY.taipei.name },
  { value: "newtaipei", label: CITY.newtaipei.name },
  { value: "other", label: OTHER_LABEL },
];
export const cityLabel = (c: CityChoice): string => (c === "other" ? OTHER_LABEL : CITY[c].name);
export const isCityChoice = (v: unknown): v is CityChoice => v === "taipei" || v === "newtaipei" || v === "other";

/** 選了其他縣市時，結果頁上方的一行說明（照 docs/pages/care-entry/1_breadboard.md「結果頁共同區塊」的原句）。 */
export const OTHER_CITY_NOTE = "附近單位與各縣市申請網址目前只收錄臺北市與新北市";

/* ===== 直接申請長照 ===== */
export interface ApplyAction {
  label: string;
  href: string;
  /** 開新分頁的外部網址（label 要帶 ↗）；電話不是 */
  external: boolean;
}

/** 選縣市後「直接申請長照」按鈕該是什麼：雙北是各縣市的線上申請；其他縣市撥 1966。 */
export function applyAction(c: CityChoice): ApplyAction {
  if (c === "other") return { label: "撥打 1966 申請", href: "tel:1966", external: false };
  return { label: CITY[c].name + "線上申請 ↗", href: CITY[c].ltcApply, external: true };
}

/* ===== 其他縣市的結果頁文字 ===== */
const TEL_1966: ResultCta = { kind: "tel", label: "撥打 1966", tel: "1966" };
const APPLY_1966: ResultCta = { kind: "tel", label: "撥打 1966 申請", tel: "1966" };

const hasLink = (t: Text): boolean => typeof t !== "string" && t.some((p) => typeof p !== "string" && "link" in p);

/**
 * 其他縣市的結果頁：以 getResult(id, "taipei") 為底，只留不依縣市的部分。
 * 依縣市的部分（臺北專屬的主按鈕、說明句、怎麼做、下一步、同時可以做的電話）整塊拿掉或換成撥 1966，不另外寫句子。
 * - 第 2 列：說明句只留「評估時，把日常需要幫忙的地方說清楚。」那一句；怎麼做拿掉「用上面的按鈕查詢」那一條；主按鈕改撥 1966。
 * - 第 3、4、10 列：主按鈕改撥 1966（不列單位）；怎麼做拿掉夾著臺北線上申請連結的那一條。
 * - 第 8、9 列：主按鈕改「撥打 1966 申請」；怎麼做整塊拿掉（臺北專屬的 email、勾選格、要準備）；下一步拿掉第一步（臺北的 24 小時）。
 * - 同時可以做：依縣市的電話（臺北 1999 轉 1875）拿掉；不依縣市的（撥 1966、瀏覽其他資源）保留。
 */
export function getResultOther(id: ResultId): ResolvedResult {
  const r = getResult(id, "taipei");
  let { lead, how, after } = r;
  let cta: ResultCta = r.cta;
  let codo = r.codo;

  if (id === 2) {
    // 說明句是兩段：第一段是臺北專屬的 24 小時來電，第二段不依縣市，只留第二段
    if (Array.isArray(lead) && lead.length > 1) lead = [lead[lead.length - 1]];
    how = how.filter((t) => !(typeof t === "string" && t.includes("上面的按鈕")));
  }
  how = how.filter((t) => !hasLink(t));
  if (id === 8 || id === 9) {
    how = [];
    after = after.slice(1);
    cta = APPLY_1966;
  } else if (id === 2 || cta.kind === "near" || cta.kind === "url") {
    cta = TEL_1966;
  }
  // 依縣市的「同時可以做」：第 7、12 列主按鈕就是 1966，新北的寫法（打 1966 時請專線人員介紹共照中心）全國通用，借用；
  // 其他列的 dxSuspect 卡片、或電話是臺北備援電話（1999 轉 1875）的卡片，整張拿掉。
  if (codo && (id === 7 || id === 12)) codo = getResult(id, "newtaipei").codo;
  else if (codo && (codo.when === "dxSuspect" || codo.tel?.tel === TEL_BACKUP.taipei.tel)) codo = undefined;
  // 第 1、2、5、11 列的 codo 不依縣市，原樣保留；第 1 列的 codo 是「看可能討論的服務」，頁面沒有第二層，由頁面層拿掉
  return { ...r, lead, how, after, cta, codo };
}
