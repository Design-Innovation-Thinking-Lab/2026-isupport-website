"use client";

import { CITY_CHOICES, isCityChoice, type CityChoice } from "@/lib/care/region";
import type { Region } from "@/lib/care/check";
import { DISTRICTS } from "@/lib/care/units";

interface RegionPickerProps {
  value: Region;
  onChange: (next: Region) => void;
  /** 需要行政區（附近的單位）時為 true；其他縣市一律不問行政區 */
  withDistrict?: boolean;
  /** 讓同一頁有兩個選擇器時 id 不重複 */
  idPrefix?: string;
}

/** 地區選擇：縣市（臺北市、新北市、其他縣市），需要時再選行政區。換縣市時清掉原本的行政區。 */
export default function RegionPicker({ value, onChange, withDistrict = false, idPrefix = "region" }: RegionPickerProps) {
  const showDistrict = withDistrict && (value.city === "taipei" || value.city === "newtaipei");
  return (
    <div className="care-region">
      <label htmlFor={idPrefix + "-city"} className="care-muted">家人住的縣市</label>
      <select
        id={idPrefix + "-city"}
        className="care-select"
        value={value.city ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChange(isCityChoice(v) ? { city: v as CityChoice } : {});
        }}
      >
        <option value="">請選擇縣市</option>
        {CITY_CHOICES.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>
      {showDistrict && value.city && value.city !== "other" && (
        <>
          <label htmlFor={idPrefix + "-district"} className="care-muted">行政區</label>
          <select
            id={idPrefix + "-district"}
            className="care-select"
            value={value.district ?? ""}
            onChange={(e) => onChange({ city: value.city, ...(e.target.value ? { district: e.target.value } : {}) })}
          >
            <option value="">請選擇行政區</option>
            {DISTRICTS[value.city].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
