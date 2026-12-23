import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { stockImage } from "@/lib/stock-image";
import { CARE_GOALS, CARE_GROUPS } from "@/components/care/care-goals";
import { TwDisc } from "@/components/ui/TwIcon";
import { applyAction, type CityChoice } from "@/lib/care/region";

export const metadata: Metadata = {
  title: "照顧資源",
  description: "申請長照、找人照顧、補助和諮詢窗口。目前收錄臺北市與新北市。",
};

/** 申請長照三顆按鈕：字樣與網址用 applyAction（lib/care/region.ts），縣市名稱寫在按鈕下面。 */
const APPLY: ReadonlyArray<{ city: CityChoice; note: string }> = [
  { city: "other", note: "其他縣市" },
  { city: "taipei", note: "臺北市" },
  { city: "newtaipei", note: "新北市" },
];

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

export default function ResourcesPage() {
  const diagnosis = CARE_GOALS.diagnosis;
  return (
    <div className="tw-page">
      <header className="tw-phero">
        <div className="tw-phero-tx">
          <span className="tw-en" aria-hidden="true">CARE RESOURCES</span>
          <h1>照顧資源</h1>
          <p>家人需要照顧時，依你現在碰到的事挑一項，直接看可以怎麼做。</p>
        </div>
        <Image src={stockImage("/images/soco/soco_26610.png")} alt="" width={1080} height={1080} priority />
      </header>

      <div className="tw-pwrap">
        <Link href={diagnosis.href} className="tw-pc">
          <span className="tw-pstage">
            <Image src={stockImage("/images/soco/t_16169.png")} alt="" width={768} height={558} />
          </span>
          <span className="tw-ptx">
            <b>{diagnosis.title}</b>
            <span className="tw-pd">{diagnosis.desc}</span>
            <span className="tw-lbtn">看怎麼確認</span>
          </span>
        </Link>

        {/* 其他頁的「← 照護資源」返回連結都是 /resources#confirmed，這個 id 要留著 */}
        <div className="tw-rgroups" id="confirmed">
          {CARE_GROUPS.map((group, gi) => (
            <section className="tw-rgroup" key={group.title} aria-labelledby={`care-group-${gi}`}>
              <h2 id={`care-group-${gi}`}>{group.title}</h2>
              <ul className="tw-rlist">
                {group.goals.map((k) => {
                  const g = CARE_GOALS[k];
                  return (
                    <li key={k}>
                      <Link href={g.href} className="tw-rlink">
                        <TwDisc name={g.icon} />
                        <span className="tw-rt">
                          <b>{g.title}</b>
                          <span>{g.desc}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <section className="tw-reserve" id="apply" aria-labelledby="apply-h">
        <h2 id="apply-h">已經確定要申請長照？</h2>
        <ul>
          {APPLY.map(({ city, note }) => {
            const act = applyAction(city);
            const label = act.label.replace(/ ↗$/, "");
            return (
              <li key={city}>
                {act.external ? (
                  <a className="tw-rv tw-web" href={act.href} target="_blank" rel="noopener noreferrer" data-ga="apply" data-ga-service="ltc" data-ga-city={city}>
                    {label}
                    <ExtIcon />
                  </a>
                ) : (
                  <a className="tw-rv tw-tel" href={act.href}>
                    <PhoneIcon />
                    {label}
                  </a>
                )}
                <p className="tw-rn">{note}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
