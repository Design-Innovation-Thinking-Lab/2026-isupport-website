"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics/events";
import QuestionCard from "./QuestionCard";
import { useRegion } from "./useRegion";
import { askedQuestions, dxPrefilled, nextUnasked, parseFrom, pruneAnswers, resultOf, toFlow, withRegion, type CheckAnswers, type CheckFrom } from "@/lib/care/check";
import { needsDistrict } from "@/lib/care/flow";
import { QS } from "@/lib/care/questions";
import { CITY_CHOICES, isCityChoice } from "@/lib/care/region";
import { loadCheck, saveCheck } from "@/lib/care/storage";
import { DISTRICTS } from "@/lib/care/units";
import type { QuestionId } from "@/lib/care/types";

const QUESTION_IDS: readonly QuestionId[] = ["stage", "dx", "life", "inpatient", "elder", "city"];
const isQuestionId = (v: string | null): v is QuestionId => !!v && (QUESTION_IDS as readonly string[]).includes(v);

/** 回到進入判斷的地點（breadboard Q1：上一題 → G1／HOME／G4）。 */
const ORIGIN: Record<CheckFrom, string> = { home: "/resources", care: "/resources/goal/care", confirmed: "/resources#confirmed" };

/** 判斷題：一次顯示一題，照 flow.ts 的 questionSequence 決定要問哪些；答案存在 sessionStorage，答完導到結果頁。 */
export default function CheckFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const from = parseFrom(params.get("from"));
  const editParam = params.get("edit");
  const { region, ready, setRegion } = useRegion();

  const [answers, setAnswers] = useState<CheckAnswers>({});
  const [qid, setQid] = useState<QuestionId | null>(null);
  const [editing, setEditing] = useState(false);
  const startedRef = useRef(false);

  // 載入後才讀得到 sessionStorage：換了進入的地點就重新開始，同一個地點接著上次的答案
  useEffect(() => {
    if (!ready) return;
    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("check_start");
    }
    const saved = loadCheck();
    const base: CheckAnswers = saved && saved.from === from ? saved.answers : {};
    const seq = askedQuestions(withRegion(base, region), from, region);
    const start = isQuestionId(editParam) && seq.includes(editParam) ? editParam : (nextUnasked(base, from, region) ?? seq[0]);
    /* eslint-disable react-hooks/set-state-in-effect */
    setAnswers(base);
    setEditing(isQuestionId(editParam));
    setQid(start);
    /* eslint-enable react-hooks/set-state-in-effect */
    // 只在載入時跑一次；之後的答案變動由下面的處理函式負責
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, from, editParam]);

  const effective = useMemo(() => withRegion(answers, region), [answers, region]);
  const seq = useMemo(() => askedQuestions(effective, from, region), [effective, from, region]);

  if (!qid) return <p className="care-muted" role="status">正在載入題目…</p>;

  const def = QS[qid];
  const idx = seq.indexOf(qid);
  const flow = toFlow(effective, from);
  const maxQ = dxPrefilled(from) ? 5 : 6;
  const value = qid === "city" ? effective.city : (answers[qid] as string | string[] | undefined);
  const hasValue = Array.isArray(value) ? value.length > 0 : !!value;

  const commit = (next: CheckAnswers, nextRegion = region) => {
    const pruned = pruneAnswers(next, from, nextRegion);
    setAnswers(pruned);
    saveCheck({ from, answers: pruned });
  };

  const change = (v: string | string[]) => {
    if (qid === "city") {
      if (!isCityChoice(v)) return;
      const r = { city: v };
      setRegion(r);
      commit({ ...answers, city: v, district: undefined }, r);
      return;
    }
    commit({ ...answers, [qid]: v });
  };

  const setDistrict = (d: string) => {
    const city = effective.city;
    if (!city || city === "other") return;
    const r = { city, ...(d ? { district: d } : {}) };
    setRegion(r);
    commit({ ...answers, city, district: d || undefined }, r);
  };

  /** 目前答案下，這題之後還有沒有要問的題目 */
  const nextOf = (a: CheckAnswers): QuestionId | undefined => {
    const full = withRegion(a, region);
    const s = askedQuestions(full, from, region);
    const pos = s.indexOf(qid);
    if (editing) return nextUnasked(a, from, region);
    return pos >= 0 ? s[pos + 1] : undefined;
  };

  const finish = (a: CheckAnswers) => {
    const full = withRegion(a, region);
    saveCheck({ from, answers: a });
    trackEvent("check_result", { result: resultOf(full, from) });
    // 沒問過縣市（例如第 1 題答「已經有個管師」直接到 R1）就不帶縣市，結果頁才不會寫「目前地區：臺北市」
    const query = full.city ? `?city=${full.city}` : "";
    router.push(`/resources/result/${resultOf(full, from)}${query}`);
  };

  const go = (a: CheckAnswers) => {
    const n = nextOf(a);
    if (n) setQid(n);
    else finish(a);
  };

  const hasNext = !!nextOf(answers);
  const primaryLabel = hasNext ? "下一題" : editing ? "更新結果" : "看建議的下一步";

  const options: ReadonlyArray<readonly [string, string]> = qid === "city" ? CITY_CHOICES.map((c) => [c.value, c.label] as const) : (def.opts ?? []);
  const showDistrict = qid === "city" && (effective.city === "taipei" || effective.city === "newtaipei") && needsDistrict(flow);

  return (
    <QuestionCard
      qid={qid}
      def={def}
      options={options}
      value={value}
      onChange={change}
      progress={`第 ${Math.max(idx, 0) + 1} 題（最多 ${maxQ} 題）`}
      progressValue={(Math.max(idx, 0) + 1) / maxQ}
      primaryLabel={primaryLabel}
      // 結果會是共照中心或據點（R3、R4、R10）時，行政區也要選，結果頁一出來才有單位可以打（breadboard 待決 9）
      primaryDisabled={!hasValue || (showDistrict && !effective.district)}
      onPrimary={() => go(answers)}
      prevLabel="上一題"
      onPrev={() => {
        if (idx > 0) setQid(seq[idx - 1]);
        else router.push(ORIGIN[from]);
      }}
      onSkip={def.noSkip ? undefined : () => {
        const skipped = { ...answers, [qid]: def.multi ? [] : "" } as CheckAnswers;
        commit(skipped);
        go(skipped);
      }}
      extra={showDistrict && effective.city && effective.city !== "other" ? (
        <div className="care-region tw-fld">
          <label htmlFor="q-district">行政區（找附近的單位）</label>
          <select id="q-district" className="care-select" value={effective.district ?? ""} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">請選擇行政區</option>
            {DISTRICTS[effective.city].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      ) : undefined}
    />
  );
}
