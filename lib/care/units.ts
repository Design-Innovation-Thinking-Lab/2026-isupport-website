// 附近的失智共照中心與據點。
// 臺北：讀 data/taipei-dementia-units.json（臺北市失智症服務網官方通訊錄），只回傳 review_status 為 verified 的單位。
// 新北：共照中心 14 家，逐字複製自 docs/prototypes/care-entry-v2/index.html 的 UNITS.newtaipei（2026-11-08 讀取的官方頁）。
//       新北沒有據點名單：畫面寫「撥 1966 或共照中心詢問附近據點」。
import taipeiRaw from "@/data/taipei-dementia-units.json";
import type { CareUnit, CityCode, SourceRef, UnitType } from "./types";

/* ===== 行政區 ===== */
export const DISTRICTS: Record<CityCode, readonly string[]> = {
  taipei: ["中正區", "大同區", "中山區", "松山區", "大安區", "萬華區", "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區"],
  newtaipei: ["板橋區", "三重區", "中和區", "永和區", "新莊區", "新店區", "土城區", "蘆洲區", "汐止區", "樹林區", "淡水區", "鶯歌區", "三峽區", "瑞芳區", "五股區", "泰山區", "林口區", "深坑區", "石碇區", "坪林區", "三芝區", "石門區", "八里區", "平溪區", "雙溪區", "貢寮區", "金山區", "萬里區", "烏來區"],
};

/* ===== 名單出處 ===== */
export const UNITS_SRC: Record<CityCode, SourceRef> = {
  taipei: { label: "臺北市失智症服務網通訊錄", url: "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE", checked: "2026-11-01" },
  newtaipei: { label: "新北市失智症共照網共照中心名單", url: "https://www.missing.ntpc.gov.tw/w/missing/source_20120416235343870?id=20120415313604038", checked: "2026-11-08" },
};

/* ===== 新北共照中心 ===== */
export const NTPC_CC: CareUnit[] = [
   {
    "name": "醫療財團法人徐元智先生醫藥基金會亞東紀念醫院",
    "district": "板橋區",
    "phone": "(02)7728-2529",
    "tel": "0277282529"
   },
   {
    "name": "衛生福利部雙和醫院(委託臺北醫學大學興建經營)",
    "district": "中和區",
    "phone": "(02)2249-0088 分機 8185",
    "tel": "0222490088,8185"
   },
   {
    "name": "天主教耕莘醫療財團法人耕莘醫院",
    "district": "新店區",
    "phone": "(02)2219-3391 分機 65606",
    "tel": "0222193391,65606"
   },
   {
    "name": "佛教慈濟醫療財團法人台北慈濟醫院",
    "district": "新店區",
    "phone": "(02)6628-9779 分機 5516",
    "tel": "0266289779,5516"
   },
   {
    "name": "汐止國泰綜合醫院",
    "district": "汐止區",
    "phone": "(02)2648-2121 分機 2021 續轉 2080",
    "tel": "0226482121,2021,2080"
   },
   {
    "name": "淡水馬偕紀念醫院",
    "district": "淡水區",
    "phone": "02-2809-4661 分機 2687",
    "tel": "0228094661,2687"
   },
   {
    "name": "行天宮醫療志業醫療財團法人恩主公醫院",
    "district": "三峽區",
    "phone": "(02)2672-3456 分機 8736",
    "tel": "0226723456,8736"
   },
   {
    "name": "天主教輔仁大學附設醫院",
    "district": "泰山區",
    "phone": "(02)8512-8888 分機 25253",
    "tel": "0285128888,25253"
   },
   {
    "name": "天主教永和耕莘醫院",
    "district": "永和區",
    "phone": "(02)2928-6060 分機 21402",
    "tel": "0229286060,21402"
   },
   {
    "name": "新北市立土城醫院（委託長庚醫療財團法人興建經營）",
    "district": "土城區",
    "phone": "(02)2263-0588 分機 2462",
    "tel": "0222630588,2462"
   },
   {
    "name": "衛生福利部臺北醫院",
    "district": "新莊區",
    "phone": "(02)2276-5566 分機 3279",
    "tel": "0222765566,3279"
   },
   {
    "name": "國立台灣大學醫學院附設醫院金山分院",
    "district": "金山區",
    "phone": "(02)2498-9898 分機 7633",
    "tel": "0224989898,7633"
   },
   {
    "name": "新北市立聯合醫院",
    "district": "三重區",
    "phone": "(02)2257-5151 分機 2927",
    "tel": "0222575151,2927"
   },
   {
    "name": "豐榮醫院",
    "district": "新店區",
    "phone": "02-2212-2111 分機 1010",
    "tel": "0222122111,1010"
   }
  ];

/* ===== 臺北：由官方通訊錄 JSON 轉成原型用的名單 ===== */
interface TaipeiRaw {
  type: string;
  official_name: string;
  official_district: string;
  phone: string;
  hours: string | null;
  review_status: string;
}

/**
 * 電話欄有手機號碼（09 開頭、共 10 碼）的單位不放進名單：原型與 check_units_1108 都有這條規則。
 * 手機也可能接在市話後面（例如「(02)2500-0261 0911389360」），所以整串都要找。
 */
const isMobile = (phone: string): boolean => /(?<![\d-])09\d{2}-?\d{3}-?\d{3}(?!\d)/.test(phone);

/**
 * 官方電話字串轉成可撥的號碼：區碼 02，分機用逗號接在後面（例如「(02)2858-7000#8132」→「0228587000,8132」）。
 * 官方寫兩個分機（例如「#101、108」）時只撥第一個：原型把兩個分機的數字接成「101108」，撥出去是錯的分機。
 */
export function dialNumber(phone: string): string {
  const m = phone.match(/^(.*?)\s*(?:#|分機|轉)\s*(\d+)/);
  const main = (m ? m[1] : phone).replace(/\D/g, "");
  const ext = m ? m[2] : "";
  const full = main.length === 8 ? "02" + main : main;
  return ext ? full + "," + ext : full;
}

/** 臺北名單：cc 共照中心（官方通訊錄類型 cc）、unit 據點（類型 general）。權責型據點（bpsd）原型沒有放，這裡也不放。 */
const TAIPEI_TYPE: Record<UnitType, string> = { cc: "cc", unit: "general" };

function taipeiUnits(district: string, type: UnitType): CareUnit[] {
  return (taipeiRaw.units as TaipeiRaw[])
    .filter((u) => u.review_status === "verified" && u.type === TAIPEI_TYPE[type] && u.official_district === district && !isMobile(u.phone))
    .map((u) => ({ name: u.official_name, phone: u.phone, tel: dialNumber(u.phone), ...(u.hours ? { hours: u.hours } : {}) }));
}

/**
 * 某縣市某行政區的單位，依來源順序，只做行政區精確比對。
 * 這一區沒有時回傳空陣列：原型沒有「改列同縣市其他區」的函式，結果頁改寫成撥電話詢問的句子。
 * 新北沒有據點名單，type 為 unit 時回傳空陣列。
 */
export function listUnits(q: { city: CityCode; district: string; type: UnitType }): CareUnit[] {
  if (!q.district) return [];
  if (q.city === "taipei") return taipeiUnits(q.district, q.type);
  return q.type === "cc" ? NTPC_CC.filter((u) => u.district === q.district) : [];
}

/* ===== 單位卡片用：帶行政區與地址的單位 ===== */
/**
 * 單位卡片要顯示行政區與地址。臺北的官方通訊錄有 address 欄，新北的共照中心名單沒有地址欄，所以新北的 addr 是 undefined（畫面不顯示地址）。
 * 名單篩選規則和 listUnits 相同；listUnits 的回傳內容不變。
 */
export interface PlacedUnit extends CareUnit {
  district: string;
  addr?: string;
}

function taipeiPlaced(district: string, type: UnitType): PlacedUnit[] {
  return (taipeiRaw.units as Array<TaipeiRaw & { address?: string | null }>)
    .filter((u) => u.review_status === "verified" && u.type === TAIPEI_TYPE[type] && u.official_district === district && !isMobile(u.phone))
    .map((u) => ({ name: u.official_name, phone: u.phone, tel: dialNumber(u.phone), district, ...(u.hours ? { hours: u.hours } : {}), ...(u.address ? { addr: u.address } : {}) }));
}

function placedIn(city: CityCode, district: string, type: UnitType): PlacedUnit[] {
  if (city === "taipei") return taipeiPlaced(district, type);
  return type === "cc" ? NTPC_CC.filter((u) => u.district === district).map((u) => ({ ...u, district })) : [];
}

/** 某行政區的單位（帶地址）。沒有行政區或這一區沒有時回傳空陣列。 */
export function placedUnits(q: { city: CityCode; district: string; type: UnitType }): PlacedUnit[] {
  return q.district ? placedIn(q.city, q.district, q.type) : [];
}

/**
 * 這一區沒有單位時，改列同縣市其他行政區的單位，依 DISTRICTS 的順序，最多 NEARBY_LIMIT 家。
 * 這是「同縣市的其他幾間」，沒有算距離，畫面不能寫成「最近」。
 */
export function otherDistrictUnits(q: { city: CityCode; district: string; type: UnitType }): PlacedUnit[] {
  return DISTRICTS[q.city]
    .filter((d) => d !== q.district)
    .flatMap((d) => placedIn(q.city, d, q.type))
    .slice(0, NEARBY_LIMIT);
}

/** 共照中心名單頁：某縣市全部的單位，依 DISTRICTS 的順序分區列出；沒有單位的行政區不列。 */
export function cityUnitsByDistrict(city: CityCode, type: UnitType): { district: string; units: PlacedUnit[] }[] {
  return DISTRICTS[city]
    .map((district) => ({ district, units: placedIn(city, district, type) }))
    .filter((g) => g.units.length > 0);
}

/** 結果頁一次最多列幾家。 */
export const NEARBY_LIMIT = 3;

/** 結果頁「附近的單位」：listUnits 的前 3 家。 */
export function nearUnits(q: { city: CityCode; district: string; type: UnitType }): CareUnit[] {
  return listUnits(q).slice(0, NEARBY_LIMIT);
}
