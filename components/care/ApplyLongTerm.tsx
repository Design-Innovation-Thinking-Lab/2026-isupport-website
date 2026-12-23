"use client";

import { applyAction, CITY_CHOICES, isCityChoice, type CityChoice } from "@/lib/care/region";
import { useRegion } from "./useRegion";

/**
 * 直接申請長照：選縣市後，按鈕換成該縣市的線上申請；其他縣市顯示撥打 1966。
 * 照護資源頁與找人照顧頁共用。縣市和其他頁共用同一個「地區」（sessionStorage），選一次就沿用。
 */
export default function ApplyLongTerm({ id = "apply", initial = "taipei" }: { id?: string; initial?: CityChoice }) {
  const { region, setRegion } = useRegion();
  const city: CityChoice = region.city ?? initial;
  const act = applyAction(city);
  return (
    <section className="tw-card tw-apply" id={id} aria-labelledby={id + "-h"}>
      <h2 id={id + "-h"}>直接申請長照</h2>
      <div className="care-apply-form">
        <select
          className="care-select"
          aria-label="家人住的縣市"
          value={city}
          onChange={(e) => {
            const v = e.target.value;
            if (isCityChoice(v)) setRegion({ city: v });
          }}
        >
          {CITY_CHOICES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.value === "other" ? c.label : "家人住" + c.label}
            </option>
          ))}
        </select>
        <a className="care-btn block" href={act.href} {...(act.external ? { target: "_blank", rel: "noopener noreferrer", "data-ga": "apply", "data-ga-service": "ltc", "data-ga-city": city } : {})}>
          {act.label}
        </a>
        <p className="tail">
          不方便上網，或照顧上的問題想找人問：<a href="tel:1966">撥打 1966 長照專線 ☎</a>
        </p>
      </div>
    </section>
  );
}
