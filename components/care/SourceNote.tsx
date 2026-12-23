import { revisionUrls } from "@/lib/care/revisions";
import { CITES } from "@/lib/care/services";
import { sourceTitle } from "@/lib/care/source-titles";
import type { CityCode, SourceRef } from "@/lib/care/types";

/* 官方網站名稱：照 docs/prototypes/care-entry-v2/index.html 的 SRC_NAME；沒列到的網站顯示「官方頁面」 */
const SRC_NAME: Record<string, string> = {
  "dosw.gov.taipei": "臺北市社會局",
  "dementia.gov.taipei": "臺北市失智症服務網",
  "health.gov.taipei": "臺北市衛生局",
  "ltc.health.gov.taipei": "臺北市長照線上申請",
  "orgvacinqusys.gov.taipei": "機構空位查詢網站",
  "1966.gov.tw": "衛福部長照 1966",
  "law.moj.gov.tw": "全國法規資料庫",
  "www.mol.gov.tw": "勞動部",
  "www.careyou.ntpc.gov.tw": "新北市高齡長期照顧處",
  "service.ntpc.gov.tw": "新北市雲端櫃檯",
  "welfare.ntpc.gov.tw": "新北市社會局",
  "lkk.ntpc.gov.tw": "新北市高齡友善網",
  "atrc.aihsin.ntpc.gov.tw": "新北市輔具資源中心",
  "www.missing.ntpc.gov.tw": "新北市失智症共照網",
  "www.gov.taipei": "臺北市政府",
  "www-ws.gov.taipei": "臺北市政府",
  "laws.gov.taipei": "臺北市法規查詢系統",
  "elders.gov.taipei": "臺北與我好好慢老",
  "www.wshc.gov.taipei": "臺北市文山區健康服務中心",
  "www.gov.tw": "我的E政府",
  "www.mohw.gov.tw": "衛生福利部",
  "fw.wda.gov.tw": "勞動部勞動力發展署",
  "wedid.ntpc.gov.tw": "新北市政府",
  "www.health.ntpc.gov.tw": "新北市衛生局",
};

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

/**
 * 一項服務在某縣市的出處網址：資料的 src 加上逐欄出處（CITES）用到的網址，再加上追溯表改版句子（revisions.ts）的網址；
 * 同一個網址只列一次；合併兩個頁面時兩個都列。
 */
export function sourceUrls(serviceId: string, city: CityCode, src?: string): string[] {
  const cites = (CITES[city]?.[serviceId] ?? []).map((c) => c.url);
  return [...new Set([src, ...cites, ...revisionUrls(serviceId, city)].filter((u): u is string => !!u))];
}

/**
 * 出處的連結文字：有登記頁面標題（lib/care/source-titles.ts）就寫「機關｜頁面標題」，
 * 沒有才退回網站名稱；同樣的文字出現第二次起加編號。
 */
export function sourceLabels(urls: string[]): string[] {
  const seen: Record<string, number> = {};
  return urls.map((u) => {
    const name = sourceTitle(u) ?? SRC_NAME[hostOf(u)] ?? "官方頁面";
    seen[name] = (seen[name] ?? 0) + 1;
    return name + (seen[name] > 1 ? " " + seen[name] : "");
  });
}

/**
 * 出處標示：一個網址寫在同一行，多個網址條列；連結文字是頁面標題，開新分頁。
 * bare：外層已有「資料來源（N）」摘要列時不再重複「資料來源：」標籤（研究者 11/18：同頁不重複）。
 */
export function SourceLinks({ urls, bare = false }: { urls: string[]; bare?: boolean }) {
  if (urls.length === 0) return null;
  const labels = sourceLabels(urls);
  const link = (u: string, i: number) => (
    <a href={u} target="_blank" rel="noopener noreferrer">
      {labels[i]} ↗
    </a>
  );
  const label = bare ? null : "資料來源：";
  if (urls.length === 1) return <p className="care-cite care-source">{label}{link(urls[0], 0)}</p>;
  return (
    <div className="care-cite care-source">
      {label}
      <ul className="care-list-cite">
        {urls.map((u, i) => (
          <li key={u}>{link(u, i)}</li>
        ))}
      </ul>
    </div>
  );
}

/** 單位名單的出處一行：名稱連結加查核日。 */
export default function SourceNote({ source }: { source: SourceRef }) {
  return (
    <p className="care-src care-source">
      資料來源：
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        {source.label} ↗
      </a>
      ，查核日 {source.checked}。
    </p>
  );
}
