"use client";

import Link from "next/link";
import { GoalSec } from "./GoalShell";
import NearbyUnits from "./NearbyUnits";
import { SourceLinks } from "./SourceNote";
import { useRegion } from "./useRegion";
import { DX_UNITS_NOTE } from "@/lib/care/guide-diagnosis";
import type { CityChoice } from "@/lib/care/region";
import { DISTRICTS } from "@/lib/care/units";

/**
 * 確認失智頁：縣市在頁首切換，這裡選行政區後列出附近的失智共照中心。地區和其他頁共用。
 * 還沒選過縣市就當臺北市（和頁面上的說明卡一致）。
 */
export default function DiagnosisUnits() {
  const { region, setRegion } = useRegion();
  const city: CityChoice = region.city ?? "taipei";
  const district = city !== "other" && region.city === city ? region.district : undefined;
  return (
    <GoalSec id="g-units" hid="g-units-h" title="附近的失智共照中心" icon="pin">
      <div className="tw-card">
        {/* 追溯表第 1 項：標題下說明共照中心做什麼（官方原文在 guide-diagnosis.ts 的 DX_UNITS_NOTE） */}
        <p data-units-note="">{DX_UNITS_NOTE.text}</p>
        <SourceLinks urls={DX_UNITS_NOTE.cite.map((x) => x.url).filter((u, i, a) => a.indexOf(u) === i)} />
        {city !== "other" && (
          <div className="tw-field">
            <label htmlFor="diag-district">行政區</label>
            <select
              id="diag-district"
              className="care-select"
              value={district ?? ""}
              onChange={(e) => setRegion({ city, ...(e.target.value ? { district: e.target.value } : {}) })}
            >
              <option value="">請選擇行政區</option>
              {DISTRICTS[city].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        )}
        {city !== "other" && !district && <p>選擇行政區，就會列出附近的共照中心。</p>}
        <NearbyUnits
          city={city}
          district={district}
          type="cc"
          other={
            <a className="care-btn" href="tel:1966">
              撥打 1966 ☎
            </a>
          }
          empty={
            <Link className="care-btn" href="/resources/centers">
              看共照中心名單
            </Link>
          }
        />
        <p className="tw-more">
          <Link href="/resources/centers">看全部共照中心名單與全台地圖 →</Link>
        </p>
      </div>
    </GoalSec>
  );
}
