"use client";

import { applyAction, cityLabel } from "@/lib/care/region";
import { useRegion } from "./useRegion";

function PhoneIcon() {
  return (
    <svg className="tw-ri" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </svg>
  );
}

function ExtIcon() {
  return (
    <svg className="tw-ext" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 18L18 6M9 6h9v9" />
    </svg>
  );
}

/**
 * 申請長照色帶（原型與照顧資源頁同一塊），放在目標頁最下面：撥打 1966 申請，加上目前縣市的線上申請。
 * 縣市取自這次瀏覽的地區（頁首的縣市按鈕）；其他縣市只有撥打 1966。按鈕字樣與網址用 applyAction（lib/care/region.ts）。
 */
export default function ApplyBand({ id = "apply" }: { id?: string }) {
  const { region } = useRegion();
  const city = region.city ?? "taipei";
  const tel = applyAction("other");
  const web = city === "other" ? null : applyAction(city);
  return (
    <section className="tw-reserve" id={id} aria-labelledby={id + "-h"}>
      <h2 id={id + "-h"}>已經確定要申請長照？</h2>
      <ul>
        <li>
          <a className="tw-rv tw-tel" href={tel.href}>
            <PhoneIcon />
            {tel.label}
          </a>
          <p className="tw-rn">其他縣市</p>
        </li>
        {web && (
          <li>
            <a className="tw-rv tw-web" href={web.href} target="_blank" rel="noopener noreferrer" data-ga="apply" data-ga-service="ltc" data-ga-city={city}>
              {web.label.replace(/ ↗$/, "")}
              <ExtIcon />
            </a>
            <p className="tw-rn">{cityLabel(city)}</p>
          </li>
        )}
      </ul>
    </section>
  );
}
