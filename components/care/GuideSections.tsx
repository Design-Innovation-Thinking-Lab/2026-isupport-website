"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { GUIDE_ICON, GUIDE_TOC, type TocItem } from "./goal-ui";
import { GoalSec } from "./GoalShell";
import GoalToc from "./GoalToc";
import { SourceLinks } from "./SourceNote";
import { useRegion } from "./useRegion";
import type { TwIconName } from "@/components/ui/TwIcon";
import type { CityChoice } from "@/lib/care/region";
import { itemsFor, itemUrls, type GuideItem, type GuideLine, type GuideSection } from "@/lib/care/guides";
import { recItems, shortLine } from "@/lib/care/guide-ui";

/** 有備註（例如服務區域）的電話：一支一列，備註在左、撥打在右。 */
function NotedPhones({ item }: { item: GuideItem }) {
  const noted = (item.phones ?? []).filter((p) => p.note);
  if (noted.length === 0) return null;
  return (
    <ul className="care-phones">
      {noted.map((p) => (
        <li key={p.tel}>
          <span>{p.note}</span>
          <a href={"tel:" + p.tel} aria-label={`撥打 ${p.n}（${p.note}）`}>
            {p.n} ☎
          </a>
        </li>
      ))}
    </ul>
  );
}

/** 沒有備註的電話排成一排撥打按鈕，後面接官方頁的動作連結。 */
function ActionRow({ item }: { item: GuideItem }) {
  const plain = (item.phones ?? []).filter((p) => !p.note);
  if (plain.length === 0 && (item.links?.length ?? 0) === 0) return null;
  return (
    <div className="care-unit-act">
      {plain.map((p) => (
        <a key={p.tel} className="main" href={"tel:" + p.tel} aria-label={`撥打 ${p.n}`}>
          撥打 {p.n} ☎
        </a>
      ))}
      {item.links?.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
          {l.label} ↗
        </a>
      ))}
    </div>
  );
}

/** 有步驟小標的卡（申請的順序、等外籍看護時、看護行蹤不明時）：標題下改用珊瑚虛線（研究者 11/16：卡片裡沒有表格或藍綠色塊就用珊瑚色）。 */
const hasSteps = (item: GuideItem) => item.lines.some((l) => l.step);

/** 卡片的逐句說明：有步驟小標的句子排成編號步驟，其餘的句子接在後面條列；只有一句時寫成段落。 */
export function Lines({ lines }: { lines: readonly GuideLine[] }) {
  const steps = lines.filter((l) => l.step);
  const rest = lines.filter((l) => !l.step);
  return (
    <>
      {steps.length > 0 && (
        <ol className="tw-steps">
          {steps.map((l) => (
            <li key={l.text}>
              <b>{l.step}</b>
              {l.text}
            </li>
          ))}
        </ol>
      )}
      {rest.length === 1 && steps.length === 0 && <p>{rest[0].text}</p>}
      {(rest.length > 1 || (rest.length === 1 && steps.length > 0)) && (
        <ul>
          {rest.map((l) => (
            <li key={l.text}>{l.text}</li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * 同一頁的跳轉按鈕（確認失智頁的「找附近的失智共照中心」）：把這張卡的縣市帶進地區選擇，再捲到那一區。
 * 捲動用 scrollIntoView，區塊的 scroll-margin-top（--tw-smt，GoalToc 依導覽列加進度條的高度設定）會留出上方固定列；
 * 使用者開啟「減少動態」時直接跳過去，不做平滑捲動。沒有 JavaScript 時就是一般的錨點連結。
 */
function JumpLink({ item }: { item: GuideItem }) {
  const { region, setRegion } = useRegion();
  if (!item.jump) return null;
  const { label, href } = item.jump;
  const city = typeof item.scope === "string" && item.scope !== "all" ? item.scope : null;
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    e.preventDefault();
    if (city && region.city !== city) setRegion({ city });
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 等縣市換好、區塊重畫後再捲，停的位置才準
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
      history.replaceState(null, "", href);
      el.querySelector<HTMLElement>("select")?.focus({ preventScroll: true });
    });
  };
  return (
    <p className="tw-jump">
      <a className="care-btn" href={href} onClick={onClick}>
        {label}
      </a>
    </p>
  );
}

/** 站內其他頁的連結（不開新分頁）。 */
function GotoLink({ item }: { item: GuideItem }) {
  if (!item.goto) return null;
  return (
    <p>
      <Link className="care-ext" href={item.goto.href}>
        {item.goto.label} →
      </Link>
    </p>
  );
}

/** 一張說明卡全部攤開：標題、逐句說明、撥打按鈕、官方連結、資料來源。嵌在其他頁面（GuideList）時用。 */
export function GuideCard({ item }: { item: GuideItem }) {
  return (
    <article className="care-svc" data-guide={item.id}>
      <h3 className={hasSteps(item) ? "tw-cl" : undefined}>{item.title}</h3>
      <Lines lines={item.lines} />
      <NotedPhones item={item} />
      <ActionRow item={item} />
      <JumpLink item={item} />
      <GotoLink item={item} />
      <SourceLinks urls={itemUrls(item)} />
    </article>
  );
}

/** 推薦卡：說明直接展開，資料來源收在最下面。tag 為 true 時標「推薦」（這區還有收起來的其他卡時）。 */
function RecCard({ item, tag }: { item: GuideItem; tag: boolean }) {
  const urls = itemUrls(item);
  return (
    <article className="care-svc care-rec" data-guide={item.id} data-rec="">
      <h3 className={hasSteps(item) ? "tw-cl" : undefined}>
        {tag && <span className="care-rec-tag">推薦</span>}
        {item.title}
      </h3>
      <Lines lines={item.lines} />
      <NotedPhones item={item} />
      <ActionRow item={item} />
      <JumpLink item={item} />
      <GotoLink item={item} />
      {urls.length > 0 && (
        <details className="care-fold" data-fold="cite">
          <summary className="care-source-sum">資料來源（{urls.length}）</summary>
          <div className="care-d-body">
            <SourceLinks urls={urls} bare />
          </div>
        </details>
      )}
    </article>
  );
}

/** 收在「其他選擇」裡的卡：標題、一句話、撥打按鈕；分區電話與完整說明各自再收一層。 */
function BriefCard({ item }: { item: GuideItem }) {
  const hasNoted = (item.phones ?? []).some((p) => p.note);
  return (
    <article className="care-svc" data-guide={item.id}>
      <h3>{item.title}</h3>
      <p>{shortLine(item).text}</p>
      <ActionRow item={item} />
      {hasNoted && (
        <details className="care-fold" data-fold="phones">
          <summary>依行政區找電話</summary>
          <div className="care-d-body">
            <NotedPhones item={item} />
          </div>
        </details>
      )}
      <details className="care-fold" data-fold="detail">
        <summary>看細節</summary>
        <div className="care-d-body">
          <Lines lines={item.lines} />
          <SourceLinks urls={itemUrls(item)} />
        </div>
      </details>
    </article>
  );
}

/** 區塊標題下的一句說明（例如外籍看護頁「要等多久」的天數範圍）。 */
function SectionNote({ section }: { section: GuideSection }) {
  return section.note ? <p className="tw-sec-note">{section.note.text}</p> : null;
}

/**
 * 說明區塊（不含縣市選擇）：每個區塊一個面板，列出這個縣市看得到的說明卡；在這個縣市沒有卡的區塊整塊不出現。
 * 嵌進已經有縣市選擇的頁面時用這個（例如確認失智頁、找人照顧頁的展開區），卡片全部攤開。
 * bare 為 true 時不包面板與區塊標題，只列卡片（放進展開區裡用）。
 */
export function GuideList({ sections, city, idPrefix, bare = false }: { sections: readonly GuideSection[]; city: CityChoice | null; idPrefix: string; bare?: boolean }) {
  return (
    <>
      {sections.map((s) => {
        const items = itemsFor(s, city);
        if (items.length === 0) return null;
        if (bare) return items.map((i) => <GuideCard key={i.id} item={i} />);
        return (
          <GoalSec key={s.id} id={`${idPrefix}-${s.id}`} hid={`${idPrefix}-${s.id}-h`} title={s.title} icon={GUIDE_ICON[idPrefix]?.[s.id]} dataSection={s.id}>
            <SectionNote section={s} />
            <div className="tw-cards">
              {items.map((i) => (
                <GuideCard key={i.id} item={i} />
              ))}
            </div>
          </GoalSec>
        );
      })}
    </>
  );
}

/** 說明區最後再接一個區塊（心理支持頁的「需要有人暫時接手照顧」）：照一般區塊畫，也列進本頁目錄。 */
export interface GuideTail {
  id: string;
  title: string;
  icon: TwIconName;
  children: ReactNode;
}

/**
 * 目標頁的說明區（心理支持、預先安排、外籍看護）：縣市在頁首切換，這裡直接列出每個區塊，不先問任何問題。
 * 每區先放推薦卡（lib/care/guide-ui.ts 的 GUIDE_REC，可以一張或多張，沒指定就用第一張）並直接展開，
 * 其他卡收進「其他選擇」，每張只顯示一句話和撥打按鈕（研究者 2026-11-15 選的 B 版）。
 * idPrefix 同時是 GUIDE_REC 的頁鍵；本頁目錄的項目是這個縣市看得到的區塊（外籍看護頁另有每步重點句，見 goal-ui.ts）。
 */
export default function GuideSections({ sections, idPrefix, tail }: { sections: readonly GuideSection[]; idPrefix: string; tail?: GuideTail }) {
  const { region, ready } = useRegion();
  // 還沒讀到這次瀏覽選的地區前不依地區決定內容（useRegion 的約定）：只列全國通用的卡
  const city: CityChoice | null = ready ? (region.city ?? "taipei") : null;

  const shown = sections
    .map((s) => {
      const items = itemsFor(s, city);
      return { s, items, recs: recItems(idPrefix, s, city, items) };
    })
    .filter((x) => x.recs.length > 0);

  const cfg = GUIDE_TOC[idPrefix];
  const toc: TocItem[] = shown.map(({ s }) => ({
    id: `${idPrefix}-${s.id}`,
    title: s.title,
    k: cfg?.k?.[s.id],
    extra: cfg?.extra?.includes(s.id),
  }));
  if (tail) toc.push({ id: tail.id, title: tail.title });

  return (
    <>
      <div className="tw-wrap">
        <GoalToc items={toc} label={cfg?.label} ordered={cfg?.ordered} />
      </div>
      {shown.map(({ s, items, recs }) => {
        const rest = items.filter((i) => !recs.includes(i));
        return (
          <GoalSec key={s.id} id={`${idPrefix}-${s.id}`} hid={`${idPrefix}-${s.id}-h`} title={s.title} icon={GUIDE_ICON[idPrefix]?.[s.id]} dataSection={s.id}>
            <SectionNote section={s} />
            <div className="tw-cards">
              {recs.map((r) => (
                <RecCard key={r.id} item={r} tag={rest.length > 0} />
              ))}
              {rest.length > 0 && (
                <details className="care-others" data-more={s.id}>
                  <summary>
                    <span>
                      其他選擇
                      <small>{rest.map((i) => i.title).join("、")}</small>
                    </span>
                  </summary>
                  <div className="care-d-body">
                    {rest.map((i) => (
                      <BriefCard key={i.id} item={i} />
                    ))}
                  </div>
                </details>
              )}
            </div>
          </GoalSec>
        );
      })}
      {tail && (
        <GoalSec id={tail.id} hid={`${tail.id}-h`} title={tail.title} icon={tail.icon}>
          {tail.children}
        </GoalSec>
      )}
    </>
  );
}
