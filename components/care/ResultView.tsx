"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Expand from "./Expand";
import ResultText, { makeGlosser } from "./ResultText";
import SourceNote from "./SourceNote";
import UnitCard from "./UnitCard";
import WanderingHelp from "./WanderingHelp";
import { useRegion } from "./useRegion";
import { summaryItems, toFlow, type CheckAnswers, type CheckFrom, type Region } from "@/lib/care/check";
import { dxNorm, stageNorm } from "@/lib/care/flow";
import { TwIcon, type TwIconName } from "@/components/ui/TwIcon";
import { CITY_CHOICES, cityLabel, getResultOther, isCityChoice, OTHER_CITY_NOTE, type CityChoice } from "@/lib/care/region";
import { getResult, linkHref, showsUnsureNote, UNSURE_NOTE } from "@/lib/care/results";
import { CITY } from "@/lib/care/services";
import { loadCheck, saveCheck } from "@/lib/care/storage";
import type { CityCode, ResolvedResult, ResultCta, ResultId } from "@/lib/care/types";
import { DISTRICTS, NEARBY_LIMIT, otherDistrictUnits, placedUnits, UNITS_SRC } from "@/lib/care/units";

/** 頁首色帶的圖示：依結果挑（只影響畫面，沒有文字）。 */
const RESULT_ICON: Record<ResultId, TwIconName> = {
  1: "users",
  2: "clock",
  3: "home",
  4: "search",
  5: "ask",
  6: "bed",
  7: "ask",
  8: "file",
  9: "file",
  10: "search",
  11: "ask",
  12: "ask",
};

/** 回到進入判斷的地點。 */
const BACK: Record<CheckFrom, { href: string; label: string }> = {
  home: { href: "/resources", label: "← 照顧資源" },
  care: { href: "/resources/goal/care", label: "← 找人照顧家人" },
  confirmed: { href: "/resources#confirmed", label: "← 照顧資源" },
};

/** 主要按鈕：電話、外部網址（開新分頁）或頁內錨點。附近單位的備援電話在 ResultView 裡處理。 */
function PrimaryButton({ cta, city }: { cta: ResultCta; city: CityCode | null }) {
  if (cta.kind === "tel") return <a className="care-btn block" href={"tel:" + cta.tel}>{cta.label} ☎</a>;
  if (cta.kind === "anchor") return <a className="care-btn block" href={cta.href}>{cta.label}</a>;
  if (cta.kind === "url") {
    if (!city) return null;
    const label = cta.to === "ltcApply" ? `前往${CITY[city].name}線上申請` : cta.label;
    return <a className="care-btn block" href={linkHref(city, cta.to)} target="_blank" rel="noopener noreferrer">{label} ↗</a>;
  }
  return null;
}

interface Props {
  id: ResultId;
  /** 網址上的縣市；沒有或不認得時用這次瀏覽選過的地區 */
  cityParam: string | null;
}

/** 結果頁：上方白色面板（地區、主標題、說明句、主要按鈕、這算不算申請長照），下面是展開區。文字全部來自 lib/care/results.ts。 */
export default function ResultView({ id, cityParam }: Props) {
  const router = useRouter();
  const { region, ready, setRegion } = useRegion();
  const [answers, setAnswers] = useState<CheckAnswers>({});
  const [from, setFrom] = useState<CheckFrom>("home");
  const [hasAnswers, setHasAnswers] = useState(false);

  useEffect(() => {
    // 答案存在 sessionStorage，載入後才讀得到
    const saved = loadCheck();
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setAnswers(saved.answers);
    setFrom(saved.from);
    setHasAnswers(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const fromUrl: CityChoice | null = isCityChoice(cityParam) ? cityParam : null;
  const city: CityChoice | null = fromUrl ?? region.city ?? (ready && id !== 1 ? "taipei" : null);
  const cc: CityCode | null = city && city !== "other" ? city : null;
  const district = region.city === city && city !== "other" ? region.district : undefined;

  const r: ResolvedResult = city === "other" ? getResultOther(id) : getResult(id, cc ?? "taipei");
  const gloss = makeGlosser();
  const flowAnswers = toFlow(answers, from);
  const dx = hasAnswers ? dxNorm(flowAnswers) : null;

  // 同時可以做：「還沒確診」的卡片只在懷疑或不確定時出現；按鈕開第二層的卡片這次沒有第二層，不放；「瀏覽其他資源」連到全部照顧資源
  const shownCodo = r.codo && (r.codo.when !== "dxSuspect" || dx === "suspect") ? r.codo : null;
  const codo = shownCodo && !shownCodo.button ? shownCodo : null;
  const browse = shownCodo?.button?.act === "browse" ? shownCodo : null;

  const near = r.near;
  const nearList = near && cc && district ? placedUnits({ city: cc, district, type: near }).slice(0, NEARBY_LIMIT) : [];
  const nearOthers = near && cc && district && nearList.length === 0 ? otherDistrictUnits({ city: cc, district, type: near }) : [];
  const unitsShown = nearList.length > 0 ? nearList : nearOthers;
  const showPrimary = !(near && unitsShown.length > 0);

  const items = hasAnswers ? summaryItems(answers, from, region) : [];
  const unsure = hasAnswers && cc !== null && showsUnsureNote({ ...flowAnswers, city: cc }, cc);
  const unsureOther = hasAnswers && city === "other" && stageNorm(flowAnswers) === "unsure" && id >= 3;
  const askWander = dx !== "none";

  const changeRegion = (next: Region) => {
    setRegion(next);
    if (hasAnswers) {
      const updated = { ...answers, ...(next.city ? { city: next.city } : {}), district: next.district };
      // 「你的回答」也要跟著換地區，不能等重新整理
      setAnswers(updated);
      saveCheck({ from, answers: updated });
    }
    if (next.city) router.replace(`/resources/result/${id}?city=${next.city}`);
  };

  const nearCta = r.cta.kind === "near" ? r.cta : null;

  return (
    <div className="tw-page tw-goal tw-result">
      <div className="tw-wrap">
        <Link href={BACK[from].href} className="care-back tw-back">{BACK[from].label}</Link>
      </div>

      {/* 頁首色帶：標題、說明句、縣市按鈕（和目標頁一樣，按下去的那顆 aria-pressed） */}
      <header className="tw-ghero tw-rhead">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name={RESULT_ICON[id]} />
        </span>
        <h1 id="r-title">{r.title}</h1>
        <p><ResultText text={r.lead} city={cc} gloss={gloss} /></p>
        {unsure && cc && (
          <p className="care-muted">
            <ResultText text={UNSURE_NOTE} city={cc} gloss={(s) => s} />
          </p>
        )}
        {unsureOther && <p className="care-muted">如果可能已經申請過，<a href="tel:1966">撥打 1966 ☎</a>。</p>}
        <div className="tw-city" role="group" aria-label="家人住的縣市">
          {CITY_CHOICES.map((c) => (
            <button key={c.value} type="button" aria-pressed={city === c.value} onClick={() => { if (city !== c.value) changeRegion({ city: c.value }); }}>
              {c.label}
            </button>
          ))}
        </div>
        {city && <p className="care-muted tw-area">目前地區：{cityLabel(city)}{district ?? ""}</p>}
        {city === "other" && <p className="care-note tw-onote">{OTHER_CITY_NOTE}</p>}
      </header>

      <div className="tw-wrap tw-rbody">
      <div className="care-result-top tw-card tw-cta">
        {showPrimary && (
          <div className="care-actions">
            {nearCta ? (
              <a className="care-btn block" href={"tel:" + nearCta.fallbackTel}>
                <ResultText text={nearCta.fallbackLabel} city={cc} gloss={(s) => s} /> ☎
              </a>
            ) : (
              <PrimaryButton cta={r.cta} city={cc} />
            )}
          </div>
        )}
        <p className="care-counts">{r.applied}</p>
        {(id === 8 || id === 9) && cc && <p>不方便上網：<a href="tel:1966">撥打 1966 申請 ☎</a></p>}
      </div>

      {near && cc && (
        <section className="tw-card" aria-labelledby="r-near-h">
          <h2 id="r-near-h">附近的失智{near === "cc" ? "共照中心" : "據點"}</h2>
          {!district && (
            <p><ResultText text={`選擇行政區，就會列出附近的${near === "cc" ? "共照中心" : "據點"}。`} city={cc} gloss={gloss} /></p>
          )}
          {/* 縣市在頁首切換；行政區留在這一區，選了以後也能改 */}
          <div className="care-region tw-fld">
            <label htmlFor="near-district">行政區</label>
            <select
              id="near-district"
              className="care-select"
              value={district ?? ""}
              onChange={(e) => changeRegion({ city: cc, ...(e.target.value ? { district: e.target.value } : {}) })}
            >
              <option value="">請選擇行政區</option>
              {DISTRICTS[cc].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          {unitsShown.length > 0 && (
            <>
              {nearList.length === 0 && <p><strong>這一區沒有，以下是同縣市的其他幾間</strong></p>}
              {unitsShown.map((u) => <UnitCard key={u.name + u.phone} unit={u} />)}
              <SourceNote source={UNITS_SRC[cc]} />
            </>
          )}
        </section>
      )}

      {r.how.length > 0 && (
        <Expand title="怎麼做" id="r-how" open>
          <ul>
            {r.how.map((h, i) => (
              <li key={i}><ResultText text={h} city={cc} gloss={gloss} /></li>
            ))}
          </ul>
        </Expand>
      )}

      <Expand title="接下來會發生什麼" sub={r.afterNote || undefined} open>
        <ol>
          {r.after.map((a, i) => (
            // 用 ResultText 在子元件裡才加白話，順序才會跟畫面上的閱讀順序一致（直接呼叫 gloss 會比上方的說明句更早執行）
            <li key={i}><ResultText text={a} city={cc} gloss={gloss} /></li>
          ))}
        </ol>
      </Expand>

      {codo && (
        <section className="tw-card">
          <h2>{codo.title}</h2>
          <p><ResultText text={codo.body} city={cc} gloss={gloss} /></p>
          {codo.tel && <p>電話：<a href={"tel:" + codo.tel.tel}>{codo.tel.n}</a></p>}
        </section>
      )}
      {browse && (
        <section className="tw-card">
          <h2>{browse.title}</h2>
          <p><ResultText text={browse.body} city={cc} gloss={(s) => s} /></p>
          <Link href="/resources/all" className="care-btn ghost">{browse.button?.label}</Link>
        </section>
      )}

      {askWander && city && (
        // 點開就直接列出手鍊與指紋捺印，不先問有沒有走失過（研究者 2026-11-14）
        <Expand title="擔心家人走失：預防走失手鍊、指紋捺印" id="r-wander">
          <WanderingHelp city={city} />
        </Expand>
      )}

      {items.length > 0 && (
        <Expand title="你的回答" id="r-summary">
          <ul className="care-summary-list">
            {items.map((it) => (
              <li key={it.q}>
                <span>{it.text}</span>
                {!it.locked && it.q !== "city" && (
                  <Link href={`/resources/check?from=${from}&edit=${it.q}`} aria-label={`${it.skipped ? "補答" : "改答案"}：${it.text}`}>
                    {it.skipped ? "補答" : "改答案"}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Expand>
      )}
      </div>
    </div>
  );
}
