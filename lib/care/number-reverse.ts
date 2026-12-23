// 官方資料數字的「反方向」檢查工具（研究者 2026-11-21 定：原文句子裡有的數字，畫面一個都不能少）。
// 正方向（畫面數字都在原文裡）在 guides.test.ts。這裡只管：原文有、畫面沒有。
// 工具只有純函式；跑的地方在 guides.test.ts 的「原文裡有意義的數字，畫面上都有」。
//
// 「有意義的數字」＝ 後面接下面這些單位的數字，加上電話號碼。研究者要調界線，改這兩個常數就好。

/** 數字後面接這些單位才算「有意義」。法條條號（第 X 條、項、款）會先被排除，日期與版次也是。 */
export const UNITS = [
  "%",
  "元",
  "萬",
  "個月",
  "星期",
  "週",
  "周",
  "日",
  "天",
  "年",
  "歲",
  "次",
  "小時",
  "分鐘",
  "秒",
  "級",
  "人",
  "家",
  "張",
  "件",
  "份",
  "位",
  "名",
  "床",
  "間",
  "所",
  "種",
  "類",
  "項",
  "倍",
  "折",
  "公斤",
  "公里",
  "公尺",
  "公分",
] as const;

/** 沒有區碼的專線與緊急電話（3～4 碼）。長號碼（0 開頭）另外用格式認，分機（分機、轉、#）也認。 */
export const SHORT_PHONES = ["110", "113", "119", "165", "1922", "1925", "1950", "1955", "1957", "1966", "1999"] as const;

/** 國字數字（一到九十九）。 */
const CJK_DIGIT: Record<string, number> = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

export function cjkToInt(s: string): number | null {
  const m = s.match(/^([一二兩三四五六七八九]?)(十?)([一二三四五六七八九]?)$/);
  if (!m || s === "") return null;
  const [, a, ten, b] = m;
  if (!ten) return a && !b ? CJK_DIGIT[a] : null;
  return (a ? CJK_DIGIT[a] : 1) * 10 + (b ? CJK_DIGIT[b] : 0);
}

const nfkc = (s: string) => s.normalize("NFKC");
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 長的單位排前面（「個月」先於「月」之類）
const sortedUnits = (list: readonly string[]) => [...list].sort((a, b) => b.length - a.length).map(reEsc).join("|");
const UNIT_ALT = sortedUnits(UNITS);
const UNIT_ALT_NO_PCT = sortedUnits(UNITS.filter((u) => u !== "%"));
/** 專線短碼後面隔著空白時，除了這幾個（「1957 週一至週五」的服務時間）以外的單位都當數量：「113 年度」「110 元」。 */
const UNIT_ALT_NOT_WEEK = sortedUnits(UNITS.filter((u) => !["週", "周", "星期"].includes(u)));
const CJK_NUM = "[一二兩三四五六七八九十]+";
const RANGE_SEP = "(?:至|到|~|-|、)";

/** 國字「一」加單位後面緊接這些字時是慣用語，不是數量：「最近一年有」「一份有效」「一次性」「一家人」。 */
const IDIOM_AFTER = /^一(?:年|份|次|人|家|位|名|種|類|件|項)(?:有|的|性|致|般|樣|起|同|些|切|直|定|旦|共|併|人)/;

/** 把不算的片段（法條條號、日期戳記、版次）換成 \u0000，位置不變，讓前後文還能對得上。 */
function mask(t: string): string {
  const blank = (m: string) => "\u0000".repeat(m.length);
  return t
    .replace(/第\s*[\d一二三四五六七八九十]+\s*(?:之\s*\d+\s*)?[條項款目章節點]/g, blank)
    .replace(/\d{2,4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/g, blank)
    .replace(/\d{2,4}\s*年\s*\d{1,2}\s*月(?:底|初|份)?/g, blank)
    .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g, blank)
    .replace(/\d{1,2}\s*月(?:底|初|份)/g, blank)
    .replace(/每年\s*\d{1,2}\s*月/g, blank)
    .replace(/\d{2,4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}(?:\s*版)?/g, blank)
    .replace(/[版Vv]\s*\d+(?:\.\d+)*/g, blank);
}

/**
 * 比對數量時視為同一個單位的寫法（官方原文與畫面用字不同、但意思沒變的）。
 * 「個月」與「月」、「天」與「日」、「週」「周」「星期」、「人」「位」「名」各算同一個；其餘單位各自一個（％已被 NFKC 換成 %）。
 */
export const UNIT_SAME: Record<string, string> = { 個月: "月", 天: "日", 周: "週", 星期: "週", 位: "人", 名: "人" };
const normUnit = (u: string) => UNIT_SAME[u] ?? u;

export interface Meaningful {
  kind: "數量" | "電話";
  /** 這一個數字：阿拉伯數字（5000、1.7）、電話只留數字（0800507272）、國字數字換成阿拉伯數字 */
  num: string;
  /** 正規化後的單位（見 UNIT_SAME）；電話是空字串 */
  unit: string;
  /** 比對用的身分：數量是「數字＋單位」（70歲、5000元），電話只有數字 */
  id: string;
  /** 原文裡的寫法（NFKC 之後），例如「2至8級」「50%」「0800-507-272」 */
  raw: string;
  /** 前後各 10 字 */
  context: string;
}

/**
 * 一段文字裡有意義的數字，一個數字一筆。原文與畫面文字用同一個函式解析，兩邊的寫法（國字、範圍、千分位）才會一致。
 * 畫面文字裡 *重點* 的星號先拿掉。
 */
export function meaningfulNums(text: string): Meaningful[] {
  // 千分位逗號拿掉（5,000 → 5000），括號換成空白，粗體星號拿掉
  const t0 = nfkc(text).replace(/\*/g, "").replace(/(?<=\d),(?=\d{3}(?!\d))/g, "").replace(/[()]/g, " ");
  let t = mask(t0);
  const out: Meaningful[] = [];
  const trimRaw = (s: string) => s.replace(/[\s,，。、;；:：]+$/g, "").trim();
  const ctx = (i: number, len: number) => t0.slice(Math.max(0, i - 10), i + len + 10).replace(/\s+/g, " ");
  const take = (
    re: RegExp,
    kind: Meaningful["kind"],
    numsOf: (m: RegExpMatchArray) => string[],
    unitOf: (m: RegExpMatchArray) => string,
    skip?: (m: RegExpMatchArray) => boolean,
  ) => {
    for (const m of [...t.matchAll(re)]) {
      const i = m.index ?? 0;
      if (skip?.(m)) continue;
      const raw = trimRaw(t0.slice(i, i + m[0].length));
      const unit = normUnit(unitOf(m));
      for (const num of numsOf(m)) out.push({ kind, num, unit, id: `${num}${unit}`, raw, context: ctx(i, m[0].length) });
    }
    t = t.replace(re, (m) => "\u0000".repeat(m.length));
  };
  const arabic = (s: string) => s.match(/\d+(?:\.\d+)?/g) ?? [];
  const cjk = (s: string) => (s.match(new RegExp(CJK_NUM, "g")) ?? []).map(cjkToInt).filter((n): n is number => n !== null).map(String);
  const none = () => "";

  // 電話：分機、0 開頭的長號碼、專線短碼
  take(/(?:分機|轉|#)\s*\d{2,5}/g, "電話", (m) => arabic(m[0]), none);
  take(/(?<![\d-])0\d{1,3}[\s-]*\d{3,4}[\s-]*\d{3,4}(?![\d])/g, "電話", (m) => [m[0].replace(/\D/g, "")], none);
  // 短碼後面緊接單位時是數量（「110元」「1966次」），不是電話，留給下面的數量規則。
  // 中間隔空白時，「週、周、星期」不算單位：電話後面常接「週一至週五」，那是服務時間，電話還是電話。
  take(
    new RegExp(`(?<![\\d-])(?:${SHORT_PHONES.join("|")})(?![\\d])(?!(?:${UNIT_ALT})|\\s+(?:${UNIT_ALT_NOT_WEEK}))`, "g"),
    "電話",
    (m) => [m[0]],
    none,
  );

  // 阿拉伯數字加單位；連續的範圍（2 至 8 級、1、2 級）每個數字各算一個
  take(
    new RegExp(`((?:\\d+(?:\\.\\d+)?\\s*${RANGE_SEP}\\s*)*\\d+(?:\\.\\d+)?)\\s*(${UNIT_ALT})`, "g"),
    "數量",
    (m) => arabic(m[1]),
    (m) => m[2],
  );
  // 國字數字加單位（含「一~二人」「一至二人」「一、二人」這種範圍）
  take(
    new RegExp(`((?:${CJK_NUM}\\s*${RANGE_SEP}\\s*)*${CJK_NUM})\\s*(${UNIT_ALT_NO_PCT})`, "g"),
    "數量",
    (m) => cjk(m[1]),
    (m) => m[2],
    (m) => IDIOM_AFTER.test(t.slice(m.index ?? 0, (m.index ?? 0) + 8)),
  );
  // 單獨的「月」當期間（「3月內」）：日期已在上面遮掉；剩下的「月」只有前面是「滿、未滿、逾、超過、不足、少於」，
  // 或後面是「內、以內、以上、以下、為限」才算期間，其餘（「每年3月」「3月起」）當日期不算。
  const MONTH_BEFORE = "(?<=(?:未滿|滿|逾|超過|不足|少於)\\s*)";
  const MONTH_AFTER = "(?=\\s*(?:內|以內|以上|以下|為限))";
  for (const [numRe, numsOf] of [
    ["\\d+(?:\\.\\d+)?", arabic],
    [CJK_NUM, cjk],
  ] as const)
    for (const re of [`${MONTH_BEFORE}(${numRe})\\s*(月)`, `(${numRe})\\s*(月)${MONTH_AFTER}`])
      take(new RegExp(re, "g"), "數量", (m) => numsOf(m[1]), (m) => m[2]);
  // 百分之五十
  take(
    /百分之\s*(?:[一二兩三四五六七八九十]+|\d+)/g,
    "數量",
    (m) => (/\d/.test(m[0]) ? arabic(m[0]) : cjk(m[0].replace("百分之", ""))),
    () => "%",
  );
  return out;
}

/**
 * 畫面上出現的「身分」集合：有意義的數量（數字＋單位，兩邊用同一個函式解析），加上所有阿拉伯數字串（電話只比數字）。
 * 數字串三種讀法都收：完全不併、併連字號與千分位（「02-2720-8889」）、連空白也併（「(02) 2720-8889」）；
 * 這樣「24 小時 1925」不會被併成一串而漏掉 1925。
 */
export function shownIds(text: string): Set<string> {
  const s = new Set<string>();
  for (const m of meaningfulNums(text)) s.add(m.id);
  const t = nfkc(text).replace(/\*/g, "").replace(/[()]/g, " ");
  for (const re of [/(?!)/g, /(?<=\d)[,\-]+(?=\d)/g, /(?<=\d)[\s,\-]+(?=\d)/g])
    for (const n of t.replace(re, "").match(/\d+/g) ?? []) s.add(n);
  return s;
}

/** 原文裡的日期（含「115年12月31日」「115年6月底」「2026-11-21」），只供報告參考，不算違規。 */
export function datesIn(quote: string): string[] {
  const t = nfkc(quote);
  return [
    ...(t.match(/\d{2,4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/g) ?? []),
    ...(t.match(/\d{2,4}\s*年\s*\d{1,2}\s*月(?:底|初|份)?/g) ?? []),
    ...(t.match(/\d{2,4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}/g) ?? []),
  ];
}

export interface Omission {
  /** 原文裡有、畫面上沒有的那個數字 */
  num: string;
  /** 它的單位（正規化後；電話是空字串） */
  unit: string;
  /** 登記簿用的身分：數量是「數字＋單位」，電話只有數字 */
  id: string;
  kind: Meaningful["kind"];
  raw: string;
  context: string;
  url: string;
}

/**
 * 這一筆畫面文字（text，加上同時顯示的 more：步驟小標、同一張卡的電話按鈕）
 * 漏掉了它引用的原文裡哪些有意義的數字。數量要「數字加單位」都對得上才算有（原文「三個月內最多 3 次」，
 * 畫面只寫「最多 3 次」，3 個月算漏掉）；電話只比數字。
 */
export function findOmissions(text: string, more: string | undefined, cite: ReadonlyArray<{ url: string; q: string }>): Omission[] {
  const shown = shownIds(`${text} | ${more ?? ""}`);
  const out: Omission[] = [];
  const seen = new Set<string>();
  for (const c of cite)
    for (const m of meaningfulNums(c.q)) {
      if (shown.has(m.id) || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push({ num: m.num, unit: m.unit, id: m.id, kind: m.kind, raw: m.raw, context: m.context, url: c.url });
    }
  return out;
}
