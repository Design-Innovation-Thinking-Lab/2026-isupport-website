"use client";

import Link from "next/link";
import Linkified from "./Linkified";
import { SourceLinks } from "./SourceNote";
import { useRegion } from "./useRegion";
import { fieldUrls, HAS_NEARBY, ITEM_FIELDS, whatUrls } from "@/lib/care/directory";
import { cityLabel, OTHER_CITY_NOTE, type CityChoice } from "@/lib/care/region";
import { revisionUrls } from "@/lib/care/revisions";
import { NOT_LISTED, P1966 } from "@/lib/care/services";
import type { CityCode, CityService, Service } from "@/lib/care/types";

function Value({ v }: { v: string | string[] }) {
  if (Array.isArray(v))
    return (
      <ul>
        {v.map((x) => (
          <li key={x}>
            <Linkified text={x} />
          </li>
        ))}
      </ul>
    );
  return (
    <p>
      <Linkified text={v} />
    </p>
  );
}

/** 官方辦理頁、申請書、撥打按鈕；每個按鈕的出處列在下面。 */
function Actions({ service, city, cd }: { service: Service; city: CityCode; cd: CityService }) {
  const links = [
    cd.url && { href: cd.url, label: "官方辦理頁", field: "url" },
    cd.alsoUrl && { href: cd.alsoUrl, label: "另一個申請網址", field: "alsoUrl" },
    cd.form && { href: cd.form, label: "下載申請書", field: "form" },
  ].filter((x): x is { href: string; label: string; field: string } => !!x);
  const phones = cd.phones ?? [];
  if (links.length === 0 && phones.length === 0) return null;
  const urls = [...new Set([...links.flatMap((l) => fieldUrls(service.id, city, l.field)), ...(phones.length ? fieldUrls(service.id, city, "phones") : [])])];
  return (
    <section className="tw-card" aria-labelledby="item-act-h" id="act">
      <h2 id="item-act-h">直接辦理或打電話問</h2>
      <div className="care-unit-act">
        {links.map((l, i) => (
          <a key={l.href} className={i === 0 ? "main" : undefined} href={l.href} target="_blank" rel="noopener noreferrer" data-ga="apply" data-ga-service={service.id} data-ga-city={city}>
            {l.label} ↗
          </a>
        ))}
        {phones.map((p) => (
          <a key={p.tel} className={links.length === 0 ? "main" : undefined} href={"tel:" + p.tel} aria-label={`撥打 ${p.n}${p.note ? `（${p.note}）` : ""}`}>
            撥打 {p.n} ☎
          </a>
        ))}
      </div>
      {phones.some((p) => p.note) && (
        <ul className="care-item-notes">
          {phones
            .filter((p) => p.note)
            .map((p) => (
              <li key={p.tel}>
                {p.n}：{p.note}
              </li>
            ))}
        </ul>
      )}
      <SourceLinks urls={urls} />
    </section>
  );
}

/**
 * 單項資源（breadboard RESOURCE）：這項服務在目前縣市的每個欄位，各附官方出處。
 * 還沒讀到地區（伺服器第一次畫面）時只放全國相同的一句說明；其他縣市放說明並改撥 1966。
 */
export default function ResourceItem({ service }: { service: Service }) {
  const { region, ready } = useRegion();
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;
  const twin: CityCode | null = city === "taipei" || city === "newtaipei" ? city : null;
  const listed = twin ? !NOT_LISTED[twin].includes(service.id) : false;
  const cd: CityService = twin && listed ? service.city[twin] : {};
  const what = cd.what || service.what;
  // 還沒讀到地區時先不放（伺服器第一次畫面）；沒有出處的說明句不顯示
  const whatSrc = city ? whatUrls(service, twin && listed ? twin : "other") : [];
  // 說明下方再補的句子（2026-11-18 追溯表改版）：全國相同的加上這個縣市的，各附自己的出處
  const whatMore = city ? [...(service.whatMore ?? []), ...(cd.whatMore ?? [])] : [];
  const whatMoreSrc = city && whatMore.length > 0 ? revisionUrls(service.id, twin && listed ? twin : "other", "whatMore") : [];
  const fields = ITEM_FIELDS.filter((f) => {
    const v = cd[f.key];
    return Array.isArray(v) ? v.length > 0 : !!v;
  });

  return (
    <>
      {/* 縣市在頁首切換（CityBar）；這裡只寫現在是哪裡，其他縣市的說明寫一次 */}
      {city && (
        <div className="tw-area">
          <p className="care-muted">目前地區：{cityLabel(city)}</p>
          {city === "other" && <p className="care-note">{OTHER_CITY_NOTE}</p>}
        </div>
      )}

      {(whatSrc.length > 0 || (twin && !listed)) && (
        <section className="tw-card" aria-labelledby="item-what-h" data-field="what">
          <h2 id="item-what-h">這是什麼</h2>
          {whatSrc.length > 0 && <p>{what}</p>}
          {whatSrc.length > 0 && whatMore.map((w) => <p key={w}>{w}</p>)}
          {twin && !listed && <p className="care-note">{cityLabel(twin)}目前沒有收錄這項服務的資料，可以撥 1966 詢問。</p>}
          <SourceLinks urls={[...new Set([...whatSrc, ...(whatSrc.length > 0 ? whatMoreSrc : [])])]} />
        </section>
      )}

      {twin && listed && <Actions service={service} city={twin} cd={cd} />}

      {twin && listed && fields.length > 0 && (
        <section className="tw-card tw-cards care-item-detail" aria-labelledby="item-detail-h">
          <h2 id="item-detail-h">申請細節</h2>
          {fields.map((f) => (
            <article key={f.key} className="care-svc" data-field={f.key}>
              <h3>{f.label}</h3>
              <Value v={cd[f.key] as string | string[]} />
              <SourceLinks urls={fieldUrls(service.id, twin, f.key)} />
            </article>
          ))}
        </section>
      )}

      {(city === "other" || (twin && !listed)) && (
        <section className="tw-card" aria-labelledby="item-1966-h">
          <h2 id="item-1966-h">打 1966 問</h2>
          <div className="care-unit-act">
            <a className="main" href={"tel:" + P1966.tel}>
              撥打 {P1966.n} ☎
            </a>
          </div>
        </section>
      )}

      {HAS_NEARBY.includes(service.id) && (
        <section className="tw-card" aria-labelledby="item-near-h" data-nearby="">
          <h2 id="item-near-h">附近的單位</h2>
          <Link href="/resources/centers" className="care-linkrow">
            <span>看各行政區的失智共照中心</span>
            <b aria-hidden="true">→</b>
          </Link>
        </section>
      )}

      {service.id === "foreign_carer" && (
        <section className="tw-card" aria-labelledby="item-foreign-h">
          <h2 id="item-foreign-h">更多說明</h2>
          <Link href="/resources/goal/foreign" className="care-linkrow">
            <span>外籍看護怎麼申請、要等多久</span>
            <b aria-hidden="true">→</b>
          </Link>
        </section>
      )}
    </>
  );
}
