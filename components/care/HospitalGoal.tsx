"use client";

import { GoalSec } from "./GoalShell";
import GoalToc from "./GoalToc";
import ResultText, { makeGlosser } from "./ResultText";
import { useRegion } from "./useRegion";
import { getResultOther, type CityChoice } from "@/lib/care/region";
import { getResult } from "@/lib/care/results";
import type { CityCode, ResolvedResult, ResultCta } from "@/lib/care/types";

/** 住院頁的主要按鈕：第 6 列是捲到下方「怎麼做」的錨點；電話也處理，其他種類這一頁用不到。 */
function PrimaryButton({ cta }: { cta: ResultCta }) {
  if (cta.kind === "anchor") return <a className="care-btn block" href={cta.href}>{cta.label}</a>;
  if (cta.kind === "tel") return <a className="care-btn block" href={"tel:" + cta.tel}>{cta.label} ☎</a>;
  return null;
}

/**
 * 家人正在住院：縣市在頁首切換，直接列出結果表第 6 列（醫院的出院準備小組）的內容，不先問任何問題。
 * 文字全部來自 lib/care/results.ts 的 getResult(6, 縣市)；其他縣市用 getResultOther(6)。
 * 第 6 列的「還沒確診的話」卡片依懷疑失智才顯示，這一頁沒有回答可依，也不放（HANDOFF：住院頁拿掉懷疑失智的連結）。
 */
export default function HospitalGoal() {
  const { region } = useRegion();
  const city: CityChoice = region.city ?? "taipei";
  const cc: CityCode | null = city === "other" ? null : city;
  const r: ResolvedResult = city === "other" ? getResultOther(6) : getResult(6, city);
  const gloss = makeGlosser();
  const hasHow = r.how.length > 0;

  return (
    <>
      <div className="tw-wrap">
        <GoalToc
          items={[
            { id: "h-lead", title: r.title },
            ...(hasHow ? [{ id: "r-how", title: "怎麼做" }] : []),
            { id: "h-after", title: "接下來會發生什麼" },
          ]}
        />
      </div>

      <GoalSec id="h-lead" hid="h-title" title={r.title} icon="bed">
        <div className="tw-card">
          <p className="care-list-lead">
            <ResultText text={r.lead} city={cc} gloss={gloss} />
          </p>
          <div className="care-actions">
            <PrimaryButton cta={r.cta} />
          </div>
          <p className="care-counts">{r.applied}</p>
        </div>
      </GoalSec>

      {hasHow && (
        <GoalSec id="r-how" hid="h-how-h" title="怎麼做" icon="steps">
          <div className="tw-card care-list-panel">
            <ul>
              {r.how.map((h, i) => (
                <li key={i}>
                  <ResultText text={h} city={cc} gloss={gloss} />
                </li>
              ))}
            </ul>
          </div>
        </GoalSec>
      )}

      <GoalSec id="h-after" hid="h-after-h" title="接下來會發生什麼" icon="clock">
        <div className="tw-card care-list-panel">
          {r.afterNote && <p className="care-muted">{r.afterNote}</p>}
          <ol>
            {r.after.map((a, i) => (
              // 用元件畫，括號白話才會照閱讀順序加（直接呼叫 gloss 會比說明句與怎麼做更早執行）
              <li key={i}>
                <ResultText text={a} city={cc} gloss={gloss} />
              </li>
            ))}
          </ol>
        </div>
      </GoalSec>
    </>
  );
}
