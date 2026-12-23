"use client";

import { CITY_CHOICES, OTHER_CITY_NOTE } from "@/lib/care/region";
import { useRegion } from "./useRegion";

/**
 * 目標頁頁首的縣市切換（原型外籍看護頁的放法）：三顆按鈕，按下去的那顆 aria-pressed。
 * 縣市存在這次瀏覽的地區（useRegion），頁面上其他用到地區的元件會同步更新，所以按鈕只管改地區。
 * 還沒讀到這次瀏覽選的地區前不標按下的那顆，內容也不依地區決定（useRegion 的約定）。
 * note 為 true 時，選其他縣市會在按鈕下面寫明只收錄雙北；tel 為 true 時再附撥打 1966。
 */
export default function CityBar({ note = true, tel = false }: { note?: boolean; tel?: boolean }) {
  const { region, ready, setRegion } = useRegion();
  const city = ready ? (region.city ?? "taipei") : null;
  return (
    <>
      <div className="tw-city" role="group" aria-label="家人住的縣市">
        {CITY_CHOICES.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={city === c.value}
            onClick={() => {
              if (city !== c.value) setRegion({ city: c.value });
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      {note && city === "other" && <p className="tw-onote">{OTHER_CITY_NOTE}</p>}
      {tel && city === "other" && (
        <a className="care-btn tw-city-tel" href="tel:1966">
          撥打 1966 ☎
        </a>
      )}
    </>
  );
}
