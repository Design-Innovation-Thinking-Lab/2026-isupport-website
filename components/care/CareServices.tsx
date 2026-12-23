"use client";

import Link from "next/link";
import { useEffect } from "react";
import Expand from "./Expand";
import { GoalSec } from "./GoalShell";
import GoalToc from "./GoalToc";
import { GuideList } from "./GuideSections";
import Linkified from "./Linkified";
import { SourceLinks, sourceUrls } from "./SourceNote";
import { useRegion } from "./useRegion";
import { RESIDENTIAL_GUIDE } from "@/lib/care/guide-residential";
import { revisionUrls } from "@/lib/care/revisions";
import type { CityChoice } from "@/lib/care/region";
import { getService } from "@/lib/care/services";
import type { Service } from "@/lib/care/types";

/** 找人照顧：依家人在哪裡被照顧分三類（breadboard G1）。每類列出 SERVICES 裡對應的服務。 */
export const CARE_GROUPS: ReadonlyArray<{ key: string; title: string; ids: readonly string[] }> = [
  { key: "home", title: "請人到家裡照顧", ids: ["home_care", "respite", "foreign_carer"] },
  { key: "day", title: "白天送到照顧單位", ids: ["day_care", "family_care", "dementia_dx"] },
  { key: "stay", title: "住進照顧機構", ids: ["residential"] },
];

/** 說明下方再補的句子：全國相同的加上這個縣市的（2026-11-18 追溯表改版，文字與出處在 lib/care/revisions.ts）。 */
export function whatMoreOf(service: Service, city: CityChoice | null): string[] {
  const local = city === "taipei" || city === "newtaipei" ? (service.city[city].whatMore ?? []) : [];
  return [...(service.whatMore ?? []), ...local];
}

/** 一項服務：名稱、一句說明、依縣市的怎麼申請、其他說明、出處連結。其他縣市沒有縣市資料，只放全國相同的說明。 */
export function ServiceItem({ service, city }: { service: Service; city: CityChoice }) {
  const cd = city === "other" ? {} : service.city[city];
  const what = cd.what || service.what;
  const whatMore = whatMoreOf(service, city);
  // 其他縣市沒有縣市資料的出處；全國相同的補充句仍附它自己的出處
  const urls = city === "other" ? revisionUrls(service.id, "other", "whatMore") : sourceUrls(service.id, city, cd.src);
  return (
    <article className="care-svc">
      <h3>
        {service.name}
        {service.sub ? `（${service.sub}）` : ""}
      </h3>
      <p>{what}</p>
      {whatMore.map((w) => (
        <p key={w}>{w}</p>
      ))}
      {cd.step1 && (
        <p className="care-step">
          <strong>怎麼申請</strong>：<Linkified text={cd.step1} />
        </p>
      )}
      {cd.more && cd.more.length > 0 && (
        <ul>
          {cd.more.map((m) => (
            <li key={m}>
              <Linkified text={m} />
            </li>
          ))}
        </ul>
      )}
      {service.id === "foreign_carer" && (
        <p>
          <Link className="care-ext" href="/resources/goal/foreign">
            外籍看護怎麼申請、要等多久 →
          </Link>
        </p>
      )}
      <SourceLinks urls={urls} />
    </article>
  );
}

export default function CareServices() {
  const { region, ready } = useRegion();
  const city: CityChoice = region.city ?? "taipei";
  // 從別頁連過來指到某一類（例如錢與補助頁「看住進照顧機構的補助」連到 #care-stay）時，把那一類打開
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    if (el instanceof HTMLDetailsElement && id.startsWith("care-")) el.open = true;
  }, []);
  // 本頁目錄列三類；連到收起的那一類時，目錄會順手把它打開
  return (
    <>
      <div className="tw-wrap">
        <GoalToc items={CARE_GROUPS.map((g) => ({ id: "care-" + g.key, title: g.title }))} />
      </div>

      <GoalSec hid="care-ways-h" title="依家人在哪裡被照顧，分三類" icon="users">
        <div className="tw-acc">
          {CARE_GROUPS.map((g) => (
            <Expand key={g.key} title={g.title} id={"care-" + g.key}>
              {g.ids.map((id) => {
                const s = getService(id);
                return s ? <ServiceItem key={id} service={s} city={city} /> : null;
              })}
              {g.key === "stay" && <GuideList sections={RESIDENTIAL_GUIDE} city={ready ? city : null} idPrefix="stay" bare />}
            </Expand>
          ))}
        </div>
      </GoalSec>

      <GoalSec hid="care-check-h" title="想知道能不能申請長照？" icon="check">
        <p className="tw-cta">
          <Link href="/resources/check?from=care" className="care-btn">回答幾題，看能不能申請長照</Link>
        </p>
      </GoalSec>
    </>
  );
}
