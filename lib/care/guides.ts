// 目標頁的說明卡（心理支持、預先安排、外籍看護）：每一句畫面文字都附一段官方原文。
// 原文必須逐字出現在 docs/prototypes/care-list/checks/fixtures/sources/ 的官方頁快照裡（忽略空白），
// 畫面文字裡的數字（電話、金額、天數、年齡）都要出現在它引用的原文裡。guides.test.ts 逐句核對。
// 官方沒寫的就不放：沒有出處的段落整段不出現。
// 唯一的例外是追溯表明寫「網站自己的範圍說明」的句子：cite 留空、own 寫明依據，guides.test.ts 另外列出這幾句。
import type { CityCode, Phone } from "./types";

/** 一段官方原文：url 是官方頁網址（要有快照），q 是逐字原文。 */
export interface GuideCite {
  url: string;
  q: string;
}

/** 畫面上的一句話與它的出處。 */
export interface GuideLine {
  text: string;
  cite: GuideCite[];
  /** 步驟卡：這一步的粗體小標（例如「打 1966」）。小標裡的數字也要出現在 cite 的原文裡。 */
  step?: string;
  /** 網站自己的範圍說明（沒有官方原文）：寫追溯表的依據，cite 留空。 */
  own?: string;
}

/** 卡片適用的縣市：all 每個縣市都顯示（全國通用）；縣市代碼只在選了那個縣市時顯示；陣列列出要顯示的縣市（例如新北與其他縣市）。 */
export type GuideScope = "all" | CityCode | readonly (CityCode | "other")[];

/** 一張說明卡。 */
export interface GuideItem {
  id: string;
  scope: GuideScope;
  title: string;
  lines: GuideLine[];
  /** 撥打按鈕；號碼必須出現在 cite 的原文裡 */
  phones?: Array<Phone & { cite: GuideCite }>;
  /** 官方頁的動作連結（例如線上預約、下載書狀） */
  links?: Array<{ label: string; url: string }>;
  /** 同一頁的跳轉按鈕：href 是頁面上區塊的錨點；點了會把這張卡的縣市帶進地區選擇，再捲過去 */
  jump?: { label: string; href: string };
  /** 站內其他頁的連結（例如錢與補助頁的住宿式機構補助卡連到找人照顧頁） */
  goto?: { label: string; href: string };
}

/** 頁面上的一個區塊（例如「打電話找人談」「找人面對面談」）。 */
export interface GuideSection {
  id: string;
  title: string;
  /** 區塊標題下的一句說明（例如外籍看護頁「要等多久」的天數範圍說明） */
  note?: GuideLine;
  items: GuideItem[];
}

/** 這張卡在這個縣市看不看得到。city 為 null（還沒讀到地區）時只看全國通用的。 */
export function inScope(scope: GuideScope, city: CityCode | "other" | null): boolean {
  if (scope === "all") return true;
  if (city === null) return false;
  return typeof scope === "string" ? scope === city : scope.includes(city);
}

/**
 * 某縣市看得到的說明卡：全國通用的加上該縣市的；其他縣市只看全國通用的與明列其他縣市的。
 * city 為 null（還沒讀到這次瀏覽選的地區）時也只看全國通用的，避免回訪者先看到別的縣市的內容。
 */
export function itemsFor(section: GuideSection, city: CityCode | "other" | null): GuideItem[] {
  return section.items.filter((i) => inScope(i.scope, city));
}

/** 一張卡用到的官方網址，依出現順序、同一個只列一次。 */
export function itemUrls(item: GuideItem): string[] {
  const urls = [...item.lines.flatMap((l) => l.cite.map((c) => c.url)), ...(item.phones ?? []).map((p) => p.cite.url)];
  return [...new Set(urls)];
}
