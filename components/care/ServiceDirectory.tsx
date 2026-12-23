"use client";

import { useState } from "react";
import Link from "next/link";
import { useRegion } from "./useRegion";
import { CHANNEL_LABEL, CHANNELS, directoryServices, filterServices, itemHref, serviceSummary, topicsIn, type DirectoryFilter } from "@/lib/care/directory";
import { cityLabel, OTHER_CITY_NOTE, type CityChoice } from "@/lib/care/region";
import { TOPICS } from "@/lib/care/services";
import type { FirstChannel, Topic } from "@/lib/care/types";

/**
 * 全部照顧資源的服務清單（breadboard DIRECTORY）：用分類、申請方式篩選，點一項到單項資源頁。
 * 申請方式依目前縣市判斷（臺北、新北各自不同）；其他縣市不顯示申請方式，改提示撥 1966。
 */
export default function ServiceDirectory() {
  const { region, ready } = useRegion();
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;
  const [filter, setFilter] = useState<DirectoryFilter>({ topic: null, channel: null });
  const twin = city === "taipei" || city === "newtaipei";

  const all = directoryServices(city);
  const shown = filterServices(city, filter);
  const topics = topicsIn(all, TOPICS);
  const setTopic = (topic: Topic | null) => setFilter((f) => ({ ...f, topic }));
  const setChannel = (channel: FirstChannel | null) => setFilter((f) => ({ ...f, channel }));

  return (
    <section className="tw-card tw-dir" aria-labelledby="dir-h" id="services">
      <h2 id="dir-h">照顧服務一覽</h2>
      <p className="care-lead">長照、補助、輔具、防走失等 {all.length} 項服務，點進去看怎麼申請、要準備什麼，每一欄都附官方出處。</p>
      {city && <p className="care-muted">目前地區：{cityLabel(city)}</p>}

      <div className="care-filter" role="group" aria-label="依分類篩選">
        <span className="care-filter-label">分類</span>
        <button type="button" aria-pressed={filter.topic === null} onClick={() => setTopic(null)}>
          全部
        </button>
        {topics.map((t) => (
          <button key={t} type="button" aria-pressed={filter.topic === t} onClick={() => setTopic(filter.topic === t ? null : t)}>
            {t}
          </button>
        ))}
      </div>
      {twin ? (
        <div className="care-filter" role="group" aria-label="依申請方式篩選">
          <span className="care-filter-label">申請方式</span>
          <button type="button" aria-pressed={filter.channel === null} onClick={() => setChannel(null)}>
            不限
          </button>
          {CHANNELS.map((c) => (
            <button key={c} type="button" aria-pressed={filter.channel === c} onClick={() => setChannel(filter.channel === c ? null : c)}>
              {CHANNEL_LABEL[c]}
            </button>
          ))}
        </div>
      ) : (
        city === "other" && <p className="care-note">{OTHER_CITY_NOTE}</p>
      )}

      <p className="care-muted" aria-live="polite" data-count={shown.length}>
        {shown.length === all.length ? `共 ${all.length} 項` : `符合 ${shown.length} 項（共 ${all.length} 項）`}
      </p>
      {shown.length === 0 ? (
        <div className="care-empty" data-empty="">
          <p>沒有符合這些條件的服務。</p>
          <button type="button" className="care-btn" onClick={() => setFilter({ topic: null, channel: null })}>
            清除篩選
          </button>
        </div>
      ) : (
        <ul className="care-dir">
          {shown.map((s) => (
            <li key={s.id}>
              <Link href={itemHref(s.id)} className="care-linkrow" data-service={s.id}>
                <span>
                  <strong>
                    {s.name}
                    {s.sub ? `（${s.sub}）` : ""}
                  </strong>
                  <small>{serviceSummary(s, city)}</small>
                </span>
                <b aria-hidden="true">→</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
