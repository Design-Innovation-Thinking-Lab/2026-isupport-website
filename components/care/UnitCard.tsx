import type { PlacedUnit } from "@/lib/care/units";

/** 地圖路線：有地址用地址，沒有地址（新北名單沒有地址欄）用單位名稱搜尋。 */
export const routeUrl = (u: { name: string; addr?: string }): string =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(u.addr || u.name);

/** 單位卡片：名稱、地址、電話與時間、撥打與路線。新北名單沒有地址，就不顯示地址。 */
export default function UnitCard({ unit }: { unit: PlacedUnit }) {
  return (
    <div className="care-unit">
      <h3>{unit.name}</h3>
      {unit.addr && <p>{unit.addr}</p>}
      <p>
        {unit.phone}
        {unit.hours ? `　服務時間：${unit.hours}` : ""}　時間請來電確認
      </p>
      <div className="care-unit-act">
        <a className="main" href={"tel:" + unit.tel} aria-label={`撥打 ${unit.name}`} data-ga-category="dementia_unit">
          撥打 ☎
        </a>
        <a href={routeUrl(unit)} target="_blank" rel="noopener noreferrer" aria-label={`${unit.name}的路線（開新分頁）`}>
          路線 ↗
        </a>
      </div>
    </div>
  );
}
