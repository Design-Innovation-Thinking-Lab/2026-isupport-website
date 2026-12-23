import { SourceLinks, sourceUrls } from "./SourceNote";
import Linkified from "./Linkified";
import type { CityChoice } from "@/lib/care/region";
import { getService, NOT_LISTED } from "@/lib/care/services";

/** 防走失直接列出可以辦的事，不先問「有沒有走失過」（研究者 2026-11-14：點開就要直接推薦）。
 *  文字全部來自 lib/care/services.ts 的 bracelet、fingerprint、gps。 */
export default function WanderingHelp({ city, withGps = false }: { city: CityChoice; withGps?: boolean }) {
  const ids = ["bracelet", "fingerprint", ...(withGps ? ["gps"] : [])];

  if (city === "other") {
    return (
      <div className="care-wander-list">
        {ids.map((id) => {
          const s = getService(id);
          if (!s) return null;
          return (
            <article key={id} className="care-svc">
              <h3>{s.name.replace("預防走失：", "")}</h3>
              <p>{s.what}</p>
            </article>
          );
        })}
        <p>各縣市怎麼申請：<a href="tel:1966">撥打 1966 詢問 ☎</a></p>
      </div>
    );
  }

  return (
    <div className="care-wander-list">
      {ids.map((id) => {
        const s = getService(id);
        if (!s || NOT_LISTED[city].includes(id)) return null;
        const cd = s.city[city];
        if (!cd || Object.keys(cd).length === 0) return null;
        return (
          <article key={id} className="care-svc">
            <h3>{s.name.replace("預防走失：", "")}</h3>
            <p>{cd.what || s.what}</p>
            {[...(s.whatMore ?? []), ...(cd.whatMore ?? [])].map((w) => (
              <p key={w}>{w}</p>
            ))}
            {cd.step1 && (
              <p className="care-step">
                <strong>怎麼申請</strong>：<Linkified text={cd.step1} />
              </p>
            )}
            {(cd.form || cd.url) && (
              <p className="care-wander-act">
                {cd.form && (
                  <a className="care-btn" href={cd.form} target="_blank" rel="noopener noreferrer">下載申請書 ↗</a>
                )}
                {cd.url && (
                  <a className="care-btn" href={cd.url} target="_blank" rel="noopener noreferrer">線上申請 ↗</a>
                )}
              </p>
            )}
            {cd.prep && cd.prep.length > 0 && (
              <>
                <p><strong>要準備</strong></p>
                <ul>{cd.prep.map((x) => <li key={x}>{x}</li>)}</ul>
              </>
            )}
            {cd.fee && <p><strong>費用</strong>：{cd.fee}</p>}
            {cd.phones && cd.phones.length > 0 && (
              <ul className="care-wander-phones">
                {cd.phones.map((ph) => (
                  <li key={ph.tel}>
                    {ph.note ? `${ph.note}：` : ""}<a href={"tel:" + ph.tel}>{ph.n} ☎</a>
                  </li>
                ))}
              </ul>
            )}
            {cd.more && cd.more.length > 0 && (
              <>
                <p><strong>其他說明</strong></p>
                <ul>{cd.more.map((m) => <li key={m}><Linkified text={m} /></li>)}</ul>
              </>
            )}
            <SourceLinks urls={sourceUrls(id, city, cd.src)} />
          </article>
        );
      })}
    </div>
  );
}
