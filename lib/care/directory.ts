// 全部照顧資源（breadboard DIRECTORY）與單項資源（RESOURCE）用的篩選與欄位設定。
// 資料照舊來自 services.ts（16 項服務、逐欄出處 CITES），這裡不寫新內容。
// 研究者 2026-11-15「照建議」：申請方式的篩選依目前縣市判斷，其他縣市不顯示；
// 附近的單位只有「失智症確診、共照中心與據點」這項有名冊（連到共照中心名單），其他項先不放。
import { revisionUrls } from "./revisions";
import { channelsOf, CITES, listServices, SERVICES } from "./services";
import type { CityChoice } from "./region";
import type { CityCode, CityService, FirstChannel, Service, Topic } from "./types";

export const CHANNEL_LABEL: Record<FirstChannel, string> = { online: "線上申請", phone: "打電話", onsite: "臨櫃辦理" };
export const CHANNELS: readonly FirstChannel[] = ["online", "phone", "onsite"];

export interface DirectoryFilter {
  topic: Topic | null;
  channel: FirstChannel | null;
}

/** 單項資源頁的網址代號：服務 id 的底線換成連字號（home_care → home-care）。 */
export const itemSlug = (id: string) => id.replace(/_/g, "-");
export const itemHref = (id: string) => `/resources/item/${itemSlug(id)}`;
export function serviceBySlug(slug: string): Service | undefined {
  return SERVICES.find((s) => itemSlug(s.id) === slug);
}

/** 這個縣市看得到的服務（拿掉該縣市「不放」的）；其他縣市或還沒選時列全部。 */
export function directoryServices(city: CityChoice | null): Service[] {
  return city === "taipei" || city === "newtaipei" ? listServices(city) : listServices();
}

/** 依分類與申請方式篩選。申請方式只在雙北有意義：其他縣市不套用申請方式條件。 */
export function filterServices(city: CityChoice | null, f: DirectoryFilter): Service[] {
  return directoryServices(city).filter((s) => {
    if (f.topic && s.topic !== f.topic) return false;
    if (f.channel && (city === "taipei" || city === "newtaipei") && !channelsOf(s, city).includes(f.channel)) return false;
    return true;
  });
}

/** 清單裡實際出現的分類（照 TOPICS 的順序），沒有服務的分類不做成按鈕。 */
export function topicsIn(services: Service[], order: readonly Topic[]): Topic[] {
  return order.filter((t) => services.some((s) => s.topic === t));
}

/** 單項資源頁依序顯示的欄位與標題；出處用 CITES 裡 fields 有包含該欄位的引文。 */
export const ITEM_FIELDS: ReadonlyArray<{ key: keyof CityService; label: string }> = [
  { key: "step1", label: "怎麼申請" },
  { key: "where", label: "去哪裡辦" },
  { key: "prep", label: "要準備的文件" },
  { key: "fee", label: "費用" },
  { key: "sites", label: "可以現場領取的地方" },
  { key: "who", label: "誰會聯絡你" },
  { key: "later", label: "申請之後" },
  { key: "more", label: "其他說明" },
];

/** 某一欄的出處網址（依出現順序、不重複）。what 欄的出處也算進「這是什麼」。其他說明（more）另加追溯表改版句子的出處。 */
export function fieldUrls(serviceId: string, city: CityCode, field: string): string[] {
  const cites = (CITES[city]?.[serviceId] ?? []).filter((c) => c.fields.includes(field));
  const revised = field === "more" ? revisionUrls(serviceId, city, "more") : [];
  return [...new Set([...cites.map((c) => c.url), ...revised])];
}

/**
 * 「這是什麼」那一句的出處。縣市有自己的說明（cd.what）時用該縣市 what 欄的出處；
 * 顯示全國那句（service.what）時，用雙北頁面上同樣顯示全國那句時的 what 出處（兩邊合併、不重複）。
 * 回傳空陣列代表這句話沒有出處，畫面就不顯示它（Codex review 2026-11-15）。
 */
export function whatUrls(service: Service, city: CityChoice | null): string[] {
  if ((city === "taipei" || city === "newtaipei") && service.city[city].what) return fieldUrls(service.id, city, "what");
  const twins = (["taipei", "newtaipei"] as const).filter((c) => !service.city[c].what);
  return [...new Set(twins.flatMap((c) => fieldUrls(service.id, c, "what")))];
}

/** 清單上每項服務下面的一句說明：縣市有自己的說明就用它，否則用全國那句。 */
export function serviceSummary(service: Service, city: CityChoice | null): string {
  return (city === "taipei" || city === "newtaipei" ? service.city[city].what : undefined) || service.what;
}

/** 這項服務在這個縣市有沒有附近單位名冊（目前只有失智確診）。 */
export const HAS_NEARBY: readonly string[] = ["dementia_dx"];
