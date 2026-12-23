import type { ReactNode } from "react";
import type { QuestionDef } from "@/lib/care/questions";

export interface QuestionCardProps {
  qid: string;
  def: QuestionDef;
  /** 選項：[代號, 畫面文字]；居住地題由呼叫端把縣市選項傳進來 */
  options: ReadonlyArray<readonly [string, string]>;
  /** 單選是字串，複選是陣列；沒答是 undefined */
  value: string | string[] | undefined;
  onChange: (next: string | string[]) => void;
  progress: string;
  /** 進度條長度，0～1；只是畫面上的輔助（文字進度在 progress），沒給就不畫進度條 */
  progressValue?: number;
  primaryLabel: string;
  onPrimary: () => void;
  /** 沒選就不能按主要按鈕 */
  primaryDisabled: boolean;
  prevLabel: string;
  onPrev: () => void;
  /** 沒給就不顯示「跳過這題」（居住地與住院不能跳過） */
  onSkip?: () => void;
  /** 選項下面多出來的內容（例如行政區） */
  extra?: ReactNode;
}

/** 題目卡：一次一題。單選與複選都用 fieldset＋legend，每個選項高度至少 48px；真正的 radio／checkbox 留著（視覺上用自訂的圓點或勾選框蓋住）。 */
export default function QuestionCard(p: QuestionCardProps) {
  const multi = !!p.def.multi;
  const selected = Array.isArray(p.value) ? p.value : p.value ? [p.value] : [];
  return (
    <section className="care-panel tw-qcard" aria-labelledby={`q-${p.qid}-legend`}>
      <p className="care-muted tw-qbar" id="q-progress">{p.progress}</p>
      {p.progressValue !== undefined && (
        <div className="tw-qprog" aria-hidden="true">
          <i style={{ width: `${Math.round(Math.min(Math.max(p.progressValue, 0), 1) * 100)}%` }} />
        </div>
      )}
      <fieldset className="care-radios tw-fld">
        <legend id={`q-${p.qid}-legend`}>{p.def.title}</legend>
        {p.def.hint && <p className="care-q-hint">{p.def.hint}</p>}
        {p.def.fact && <p className="care-q-hint">{p.def.fact}</p>}
        <div className="tw-chs">
          {p.options.map(([code, label]) => (
            <label key={code} className="tw-ch">
              <input
                type={multi ? "checkbox" : "radio"}
                name={`q-${p.qid}`}
                value={code}
                checked={selected.includes(code)}
                onChange={() => {
                  if (!multi) return p.onChange(code);
                  // 複選：「都不是」「不確定」只能單獨選；勾了其他身分就把它們取消
                  const exclusive = code === "none" || code === "unsure";
                  if (selected.includes(code)) return p.onChange(selected.filter((v) => v !== code));
                  p.onChange(exclusive ? [code] : [...selected.filter((v) => v !== "none" && v !== "unsure"), code]);
                }}
              />
              <span className="tw-mk" aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {p.extra}
      <div className="care-actions tw-qgo">
        <button type="button" className="care-btn" onClick={p.onPrimary} disabled={p.primaryDisabled}>
          {p.primaryLabel}
        </button>
      </div>
      <div className="care-nav tw-qnav">
        <button type="button" className="tw-tbtn tw-prev" onClick={p.onPrev}>{p.prevLabel}</button>
        {p.onSkip && (
          <button type="button" className="tw-tbtn tw-skip" onClick={p.onSkip}>跳過這題</button>
        )}
      </div>
    </section>
  );
}
