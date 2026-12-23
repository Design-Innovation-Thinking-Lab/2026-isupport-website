"use client";

import Link from "next/link";
import { useState } from "react";
import { GoalSec } from "./GoalShell";
import { CALC_TEXT, calcLines, homeLines, identName } from "@/lib/care/calc";
import { identPct, IDENT_NOTE, IDENT_OPTS, LEVELS } from "@/lib/care/rates";

/** 試算數字依據的法規附表（全國法規資料庫）。網址照長照服務細項草稿的出處清單 T2、T4、T5。 */
const CALC_SOURCES = [
  { label: "附表二（每月額度）", url: "https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000398330&lan=C" },
  { label: "附表四（服務價格）", url: "https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000398331&lan=C" },
  { label: "附表五（自付比例）", url: "https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000398333&lan=C" },
] as const;
import type { Ident } from "@/lib/care/types";

/**
 * 長照補助試算：三個條件（長照需要等級、經濟身分、有沒有外籍看護），一進頁面就有預設值並直接顯示結果，不先按「展開」。
 * 預設是「還沒評估／不知道」與「不知道」（身分不明就用一般戶），所以一開始顯示的是各等級的範圍。
 * 每一行文字與數字由 lib/care/calc.ts 用 rates.ts 的函式算出，這裡只負責畫出來。
 */
export default function AidCalculator() {
  const [level, setLevel] = useState<number | null>(null);
  const [ident, setIdent] = useState<Ident>("unknown");
  const [foreign, setForeign] = useState(false);

  const lines = calcLines({ level, ident, foreign });

  return (
    <GoalSec id="m-calc" hid="m-calc-h" title="長照補助試算" icon="coin">
      <div className="tw-card">
      <div className="care-calc-field">
        <label htmlFor="calc-level">{CALC_TEXT.level}</label>
        <select
          id="calc-level"
          className="care-select"
          value={level === null ? "" : String(level)}
          onChange={(e) => setLevel(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">{CALC_TEXT.levelUnknown}</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {CALC_TEXT.levelPre + l + CALC_TEXT.levelPost}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="care-radios">
        <legend>{CALC_TEXT.ident}</legend>
        {IDENT_OPTS.map(([code, label]) => (
          <label key={code}>
            <input type="radio" name="calc-ident" value={code} checked={ident === code} onChange={() => setIdent(code)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <div className="care-radios">
        <label>
          <input type="checkbox" id="calc-foreign" checked={foreign} onChange={(e) => setForeign(e.target.checked)} />
          <span>{CALC_TEXT.foreign}</span>
        </label>
      </div>

      <div className="care-calc-result" aria-live="polite">
        {level === null ? (
          <div id="calc-range">
            <p>
              <strong>{CALC_TEXT.rangeHead}</strong>
              {CALC_TEXT.rangeBody}
            </p>
            <ul>{lines.map((t) => <li key={t}>{t}</li>)}</ul>
            <Link href="/resources/check?from=confirmed" className="care-btn ghost">
              {CALC_TEXT.checkLink}
            </Link>
          </div>
        ) : (
          <div id="calc-level-result">
            <p>
              <strong>{CALC_TEXT.levelHead + level + CALC_TEXT.levelPost}</strong>
            </p>
            <ul>{lines.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        )}

        <h3>{CALC_TEXT.homeHead}</h3>
        <ul id="calc-home">{homeLines(ident).map((t) => <li key={t}>{t}</li>)}</ul>
      </div>

      <p className="care-muted">
        {CALC_TEXT.basisPre + identName(ident) + CALC_TEXT.basisMid + identPct(ident) + CALC_TEXT.basisPost}
        {IDENT_NOTE}
      </p>
      <p className="care-muted">
        <strong>{CALC_TEXT.excludesLead}</strong>
        {CALC_TEXT.excludes}
        {CALC_TEXT.insurance}
      </p>
      <p className="care-muted">{CALC_TEXT.gradeHelp}</p>
      {/* 出處：長照服務細項草稿（docs/長照服務細項_白話介紹與試算_草稿_2026-11-08.md）表 2-1、2-4、2-5 與自付比例所依據的法規附表。
          LTC_RATES.source 是給開發者看的內部筆記，不放上畫面。 */}
      <p className="care-muted care-calc-src care-source">
        資料來源：長期照顧服務申請及給付辦法
        {CALC_SOURCES.map((s) => (
          <span key={s.url}>
            {"、"}
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>
          </span>
        ))}
      </p>
      </div>
    </GoalSec>
  );
}
