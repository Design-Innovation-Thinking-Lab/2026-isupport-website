"use client";

import SourceNote from "./SourceNote";
import UnitCard from "./UnitCard";
import { useRegion } from "./useRegion";
import { cityLabel, OTHER_CITY_NOTE, type CityChoice } from "@/lib/care/region";
import { cityUnitsByDistrict, UNITS_SRC } from "@/lib/care/units";

/** 全台失智共照中心地圖：沿用原本照護資源頁（現在的全部照顧資源）那張 Google 地圖。 */
export const CC_MAP = {
  view: "https://www.google.com/maps/d/viewer?mid=1hogVqkwufFOrfBJv3KnoAqoS90csUaE&hl=zh-TW",
  embed: "https://www.google.com/maps/d/embed?mid=1hogVqkwufFOrfBJv3KnoAqoS90csUaE&hl=zh-TW",
};

/**
 * 共照中心名單：選縣市後，直接依行政區列出該縣市全部的失智共照中心，不必先選行政區。
 * 其他縣市不列名單，寫明只收錄雙北、改撥 1966，下方的全台地圖照樣可以用。
 */
export default function CentersList() {
  const { region, ready } = useRegion();
  // 還沒讀到地區前不列名單（useRegion 的約定），地圖照樣顯示
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;
  const groups = city && city !== "other" ? cityUnitsByDistrict(city, "cc") : [];
  const total = groups.reduce((n, g) => n + g.units.length, 0);

  return (
    <>
      {/* 縣市在頁首切換（CityBar）；這裡只寫現在是哪裡，其他縣市的說明與電話寫一次 */}
      {city && (
        <div className="tw-area">
          <p className="care-muted">目前地區：{cityLabel(city)}</p>
          {city === "other" && (
            <>
              <p className="care-note">{OTHER_CITY_NOTE}</p>
              <a className="care-btn" href="tel:1966">撥打 1966 ☎</a>
            </>
          )}
        </div>
      )}

      {city && city !== "other" && (
        <section className="tw-card" aria-labelledby="c-list-h">
          <h2 id="c-list-h">{cityLabel(city)}的失智共照中心（{total} 間）</h2>
          {groups.map((g) => (
            <div key={g.district} className="care-district" data-district={g.district}>
              <h3 className="care-district-h">{g.district}</h3>
              {g.units.map((u) => (
                <UnitCard key={u.name + u.phone} unit={u} />
              ))}
            </div>
          ))}
          <SourceNote source={UNITS_SRC[city]} />
        </section>
      )}

      <section className="tw-card" aria-labelledby="c-map-h">
        <h2 id="c-map-h">全台失智共照中心地圖</h2>
        <p className="care-muted">
          點地圖上的標記看各縣市共照中心的位置。
          <a href={CC_MAP.view} target="_blank" rel="noopener noreferrer">在 Google 地圖開啟 ↗</a>
        </p>
        <iframe
          className="care-map"
          src={CC_MAP.embed}
          width="100%"
          height="390"
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          title="全台失智共照中心地圖"
        />
      </section>
    </>
  );
}
