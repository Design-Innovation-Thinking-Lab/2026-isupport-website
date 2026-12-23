import type { ReactNode } from "react";

// 新版 UI 的線稿圖示（取自探索期原型 docs/prototypes/care-ux/index.html 的 <symbol>，100×100）。
// 筆法：純線稿；.tw-ik 是主線，.tw-ib 是藍色重點線，.tw-idot 是藍色小點。圖示一律搭配文字，所以對報讀軟體隱藏。
const PATHS = {
  search: (<><circle className="tw-ik" cx="44" cy="43" r="21" /><path className="tw-ib" d="M33 37a13 13 0 0 1 8-8" /><path className="tw-ik" d="M60 58L80 78" /><circle className="tw-idot" cx="38" cy="46" r="1.8" /><circle className="tw-idot" cx="50" cy="46" r="1.8" /></>),
  users: (<><circle className="tw-ik" cx="34" cy="32" r="10" /><path className="tw-ik" d="M18 78V66Q18 51 34 51Q50 51 50 66V78" /><circle className="tw-idot" cx="31" cy="32" r="1.5" /><circle className="tw-idot" cx="37" cy="32" r="1.5" /><circle className="tw-ib" cx="68" cy="42" r="7" /><path className="tw-ib" d="M57 78V70Q57 58 68 58Q79 58 79 70V78" /></>),
  bed: (<><path className="tw-ik" d="M14 72V30" /><path className="tw-ik" d="M14 60H86V72" /><path className="tw-ik" d="M44 60V48H77Q86 48 86 56V60" /><rect className="tw-ib" x="21" y="47" width="16" height="13" rx="4" /><path className="tw-ib" d="M66 16V32M58 24H74" /></>),
  coin: (<><circle className="tw-ik" cx="50" cy="50" r="30" /><circle className="tw-ib" cx="50" cy="50" r="23" strokeDasharray="2 3.2" /><path className="tw-ik" d="M58 41Q58 36 50 36Q42 36 42 43Q42 49 50 50Q58 51 58 58Q58 64 50 64Q42 64 42 59M50 30V36M50 64V70" /></>),
  pin: (<><path className="tw-ik" d="M50 78C35 60 28 50 28 38A22 22 0 0 1 72 38C72 50 65 60 50 78Z" /><circle className="tw-ib" cx="50" cy="38" r="8" /><path className="tw-ib" d="M34 87Q50 93 66 87M40 82Q50 85 60 82" /></>),
  heart: (<><path className="tw-ik" d="M50 82C22 62 18 40 32 30C41 24 48 29 50 36C52 29 59 24 68 30C82 40 78 62 50 82Z" /><path className="tw-ib" d="M30 54H42L47 44L54 64L59 54H70" /></>),
  file: (<><path className="tw-ik" d="M28 14H58L74 30V86H28Z" /><path className="tw-ik" d="M58 14V30H74" /><path className="tw-ib" d="M38 44H64M38 54H64" /><circle className="tw-ik" cx="41" cy="72" r="5" /><path className="tw-ib" d="M51 72H64" /></>),
  home: (<><path className="tw-ik" d="M16 48L50 20L84 48" /><path className="tw-ik" d="M25 42V80H75V42" /><path className="tw-ib" d="M43 80V60H57V80" /><circle className="tw-idot" cx="64" cy="52" r="2.2" /></>),
  compass: (<><circle className="tw-ik" cx="50" cy="50" r="30" /><path className="tw-ib" d="M62 38L55 55L38 62L45 45Z" /><path className="tw-ik" d="M50 20V25M80 50H75M50 80V75M20 50H25" /></>),
  play: (<><rect className="tw-ik" x="18" y="26" width="64" height="48" rx="6" /><path className="tw-ib" d="M43 40V60L60 50Z" /></>),
  ask: (<><path className="tw-ik" d="M24 20H76Q84 20 84 28V58Q84 66 76 66H46L32 80V66H24Q16 66 16 58V28Q16 20 24 20Z" /><path className="tw-ib" d="M43 38Q43 30 50 30Q57 30 57 37Q57 42 50 46V49" /><circle className="tw-idot" cx="50" cy="56" r="2" /></>),
  // 目標頁的頁首與區塊標題用（原型 index.html 外籍看護頁的圖示）
  globe: (<><circle className="tw-ik" cx="35" cy="38" r="10" /><path className="tw-ik" d="M17 80V70Q17 54 35 54Q53 54 53 70V80" /><circle className="tw-idot" cx="32" cy="38" r="1.5" /><circle className="tw-idot" cx="38" cy="38" r="1.5" /><circle className="tw-ib" cx="69" cy="34" r="15" /><path className="tw-ib" d="M54 34H84M69 19Q60 34 69 49M69 19Q78 34 69 49" /></>),
  check: (<><rect className="tw-ik" x="26" y="22" width="48" height="62" rx="4" /><path className="tw-ik" d="M40 22V17Q40 15 42 15H58Q60 15 60 17V22" /><path className="tw-ib" d="M37 48L46 57L63 40" /><path className="tw-ik" d="M37 70H63" /></>),
  steps: (<><path className="tw-ik" d="M14 82H34V66H50V50H66V34H86" /><path className="tw-ib" d="M66 34V16L80 21L66 26" /><circle className="tw-idot" cx="24" cy="72" r="2" /></>),
  clock: (<><circle className="tw-ik" cx="50" cy="50" r="30" /><path className="tw-ik" d="M50 24V28M76 50H72M50 76V72M24 50H28" /><path className="tw-ib" d="M50 34V51L61 58" /></>),
  glass: (<><path className="tw-ik" d="M30 16H70M30 84H70" /><path className="tw-ik" d="M35 16V30Q35 42 50 50Q35 58 35 70V84" /><path className="tw-ik" d="M65 16V30Q65 42 50 50Q65 58 65 70V84" /><path className="tw-ib" d="M42 76H58M50 54V68" /></>),
} satisfies Record<string, ReactNode>;

export type TwIconName = keyof typeof PATHS;

/** 線稿圖示。外層的 .tw-gl（淡藍圓底）或自己的容器決定大小。 */
export function TwIcon({ name }: { name: TwIconName }) {
  return (
    <svg className="tw-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

/** 淡藍圓底＋深色線稿：入口、清單用。 */
export function TwDisc({ name }: { name: TwIconName }) {
  return (
    <span className="tw-gl" aria-hidden="true">
      <TwIcon name={name} />
    </span>
  );
}

/** 「TW iSupport」標誌文字：i 的棍子與愛心用 CSS 畫，報讀軟體讀完整站名。 */
export function TwWordmark() {
  return (
    <>
      <span className="sr-only">TW iSupport</span>
      <b className="tw-wm" aria-hidden="true">
        <span className="tw-tw">TW</span> <span className="tw-ii" />
        Support
      </b>
    </>
  );
}
