import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DX_UNITS_NOTE } from "./guide-diagnosis";
import { GUIDE_PAGES } from "./guide-pages";
import { SUBSIDY_AFTER_MOVE_IN, SUBSIDY_AMOUNT_115 } from "./guide-residential";
import { GUIDE_REC, GUIDE_SHORT, recIds, recItem, recItems, TOC_KEYS } from "./guide-ui";
import { itemsFor, type GuideCite, type GuideItem, type GuideLine } from "./guides";
import type { CityChoice } from "./region";
import { datesIn, findOmissions, meaningfulNums, shownIds, type Omission } from "./number-reverse";
import { REVISIONS } from "./revisions";

// 目標頁說明卡（心理支持、預先安排、外籍看護、確認失智、找人照顧的機構、錢與補助、預防走失）的出處核對：
// (1) 每句畫面文字至少一段原文；每段原文逐字出現在該網址的官方頁快照裡（NFKC、忽略空白）；
// (2) 畫面文字與電話裡的每一串數字，都出現在它引用的原文裡；
// (3) 畫面不寫「長輩」（研究者 2026-11-09 決定改成「家人」）；
// (4) 每張卡在臺北市、新北市、其他縣市至少有一個看得到的區塊。
// 2026-11-18 起一起核對：區塊說明句、步驟小標、外籍看護頁目錄的重點句、確認失智頁共照中心的說明句，
// 以及寫進 services.ts、results.ts、calc.ts 的追溯表改版句子（revisions.ts）。
// 沒有原文的只有追溯表明寫「網站自己的範圍說明」的句子（own），清單寫死在下面，不多不少。

const SRC_DIR = path.resolve(__dirname, "../../docs/prototypes/care-list/checks/fixtures/sources");
const nfkc = (s: string) => s.normalize("NFKC");
const strip = (s: string) => nfkc(s).replace(/\s+/g, "");
const normUrl = (u: string) => u.trim().replace(/\/$/, "");

const snaps = new Map<string, { file: string; flat: string }>();
for (const f of fs.readdirSync(SRC_DIR).filter((x) => x.endsWith(".txt"))) {
  const raw = fs.readFileSync(path.join(SRC_DIR, f), "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^URL: (.+)$/m);
  const cut = raw.indexOf("\n---\n");
  if (!m || cut < 0) continue;
  snaps.set(normUrl(m[1]), { file: f, flat: strip(raw.slice(cut + 5)) });
}

/** 數字串：括號、連字號、空白、千分位夾在數字之間時視為同一串（「(02)2720-8889」→「0227208889」）。 */
export function numRuns(s: string): string[] {
  const t = nfkc(s)
    .replace(/[()]/g, " ")
    .replace(/(?<=\d)[\s,\-]+(?=\d)/g, "");
  return t.match(/\d+/g) ?? [];
}

const CJK_DIGIT: Record<string, number> = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/** 一到九十九的國字數字（「三」「十二」「二十四」）換成阿拉伯數字；不是這種寫法就回傳 null。 */
export function cjkToInt(s: string): number | null {
  const m = s.match(/^([一二兩三四五六七八九]?)(十?)([一二三四五六七八九]?)$/);
  if (!m || s === "") return null;
  const [, a, ten, b] = m;
  if (!ten) return a && !b ? CJK_DIGIT[a] : null;
  return (a ? CJK_DIGIT[a] : 1) * 10 + (b ? CJK_DIGIT[b] : 0);
}

/**
 * 原文裡的數字：阿拉伯數字之外，也認後面接單位的國字數字（「三個月內」算 3、「二十四小時」算 24）。
 * 只認接單位的寫法，避免「三方合意」這種不是數量的字也算進去。
 */
export function quoteNums(q: string): string[] {
  const cjk = [...nfkc(q).matchAll(/([一二兩三四五六七八九十]+)(?=個月|日|天|年|次|小時|歲|級|類|項|人|家)/g)]
    .map((m) => cjkToInt(m[1]))
    .filter((n): n is number => n !== null)
    .map(String);
  return [...numRuns(q), ...cjk];
}

/**
 * more：跟這句同時顯示的其他字（步驟小標、同一張卡的電話按鈕），反向檢查把它算進畫面。
 * noReverse：反向檢查（原文有的數字畫面不能少）不適用的筆：步驟小標與電話按鈕是附屬於主句，單獨看會誤報。
 */
type Checked = { where: string; text: string; cite: GuideCite[]; own?: string; more?: string; card?: string; noReverse?: boolean };
/** 同一張卡的電話按鈕上的字。 */
const phoneText = (i: GuideItem) => (i.phones ?? []).map((p) => `${p.n} ${p.tel}`).join(" ");
/** 同一張卡所有句子與步驟小標（只用在報告：數字沒在這句、但在同卡別句時，標出來讓總監判斷）。 */
const cardText = (i: GuideItem) => [...i.lines.flatMap((l) => [l.text, l.step ?? ""]), phoneText(i)].join(" ");
const fromLine = (where: string, l: GuideLine, extra?: string, card?: string): Checked[] => [
  { where, text: l.text, cite: l.cite, own: l.own, more: [l.step, extra].filter(Boolean).join(" ") || undefined, card },
  // 步驟小標也是畫面文字，數字一樣要在原文裡
  ...(l.step ? [{ where: `${where}.step`, text: l.step, cite: l.cite, own: l.own, noReverse: true }] : []),
];

const pages = Object.entries(GUIDE_PAGES);
const allLines: Checked[] = [
  ...pages.flatMap(([page, sections]) =>
    sections.flatMap((s) => [
      ...(s.note ? fromLine(`${page}/${s.id}/note`, s.note) : []),
      ...s.items.flatMap((i) => [
        ...i.lines.flatMap((l, k) => fromLine(`${page}/${i.id}/lines[${k}]`, l, phoneText(i), cardText(i))),
        ...(i.phones ?? []).map((p, k) => ({ where: `${page}/${i.id}/phones[${k}]`, text: p.n, cite: [p.cite] as GuideCite[], noReverse: true })),
      ]),
    ]),
  ),
  // 收合時顯示的那一句（呈現設定 guide-ui.ts）也是畫面文字，照同樣規則核對
  // （收合的卡旁邊還有那張卡的撥打按鈕，所以電話按鈕上的字算畫面）
  ...Object.entries(GUIDE_SHORT).map(([id, l]) => {
    const card = pages.flatMap(([, sections]) => sections.flatMap((s) => s.items)).find((i) => i.id === id);
    return { where: `GUIDE_SHORT/${id}`, text: l.text, cite: l.cite, more: card ? phoneText(card) : undefined, card: card ? cardText(card) : undefined };
  }),
  // 外籍看護頁目錄的每步重點句
  ...Object.entries(TOC_KEYS).flatMap(([page, keys]) => Object.entries(keys).flatMap(([id, l]) => fromLine(`TOC_KEYS/${page}/${id}`, l))),
  // 確認失智頁「附近的失智共照中心」標題下的一句
  ...fromLine("DX_UNITS_NOTE", DX_UNITS_NOTE),
  // 追溯表改版寫進 services.ts、results.ts、calc.ts 的句子
  ...REVISIONS.flatMap((r) => fromLine(`REVISIONS/第${r.item}項/${"path" in r.at ? r.at.path : r.at.svc}`, r)),
];
const allItems = pages.flatMap(([page, sections]) => sections.flatMap((s) => s.items.map((i) => ({ page, section: s, item: i }))));

/**
 * 反向檢查（原文有的數字，畫面上不能少）登記簿：研究者 2026-11-21 定，金額、日期、百分比、天數、電話要逐字取自原文。
 * 鍵是「畫面文字的位置｜原文裡被省略的數字加單位（70歲、333元、3月；電話只有數字）」，值是為什麼可以省。
 * 2026-11-21 首次掃描的 34 處，研究者同日回「照建議」：內文把漏掉的數字連同所在子句逐字從原文補回；
 * 收合短句與目錄重點句改登記在 ALLOW_SUMMARY（同卡內文已寫全才放行）。這裡只留不補的條目，值寫為什麼不補。
 * 沒登記的違規會讓測試失敗；登記了但已經沒有違規的行也會失敗，登記簿才不會變成垃圾堆。
 */
const ALLOW_OMIT: Record<string, string> = {
  // 原文「三種」
  "REVISIONS/第8項/respite｜3種":
    "不補（2026-11-21 網站助手判斷，交總監決定）：原文整句是「喘息服務提供下列三種服務方式，民眾可依需要…」，含「下列」；這句在 services.ts 喘息服務 whatMore 排在已列出三種方式的 respiteThree 後面，補回會出現指向下方卻沒有清單的字，並和前一句重複「三種」。三種已寫在同一處的前一句。要補得先調 services.ts 的順序。",
};

/**
 * 摘要句放行登記（研究者 2026-11-21）：收合短句（GUIDE_SHORT）與外籍看護頁目錄重點句（TOC_KEYS）刻意寫短，
 * 漏掉的數字只要同一張卡的內文已經寫全就放行。鍵是摘要句位置，值是寫全那些數字的內文位置。
 * 程式核對（summaryProblems）：摘要句漏掉的每個「數字＋單位」都要出現在被指到的內文畫面文字裡，
 * 那句內文要引用同一個網址、含這個數字的原文；內文要在同一張卡（收合短句）或同一區（目錄重點句）。
 * 指錯位置、內文沒寫、登記了但摘要句已經沒有漏數字，都會失敗。
 */
const ALLOW_SUMMARY: Record<string, string> = {
  "GUIDE_SHORT/nt-banqiao": "support/nt-banqiao/lines[0]", // 50分鐘
  "GUIDE_SHORT/acp-newtaipei": "planning/acp-newtaipei/lines[1]", // 2人、800元、60分鐘、6人
  "GUIDE_SHORT/guard-fee-newtaipei": "planning/guard-fee-newtaipei/lines[0]", // 18歲
  "TOC_KEYS/foreign/who": "foreign/who-80/lines[0]", // 70歲、79歲
  "TOC_KEYS/foreign/how": "foreign/how-order/lines[2]", // 15日
  "TOC_KEYS/foreign/fee": "foreign/fee-amount/lines[0]", // 1個月、67元
  "TOC_KEYS/foreign/faq": "foreign/faq-absconded/lines[1]", // 3日
};

/** 一筆畫面文字漏掉的數字（反向檢查的結果）。 */
type Found = { l: Checked; o: Omission; key: string };

/** 全部畫面文字的反向檢查結果。 */
const findAll = (lines: Checked[]): Found[] =>
  lines
    .filter((l) => !l.noReverse && l.cite.length > 0)
    .flatMap((l) => findOmissions(l.text, l.more, l.cite).map((o) => ({ l, o, key: `${l.where}｜${o.id}` })));

/** 摘要句位置可以指到的內文：收合短句只能指同一張卡，目錄重點句只能指同一頁同一區的卡。 */
function sameCard(summary: string, body: string): boolean {
  const m = body.match(/^([^/]+)\/([^/]+)\/lines\[\d+\]$/);
  if (!m) return false;
  const [, page, itemId] = m;
  const short = summary.match(/^GUIDE_SHORT\/(.+)$/);
  if (short) return short[1] === itemId;
  const toc = summary.match(/^TOC_KEYS\/([^/]+)\/([^/]+)$/);
  if (toc) return toc[1] === page && !!GUIDE_PAGES[page]?.find((s) => s.id === toc[2])?.items.some((i) => i.id === itemId);
  return false;
}

/** 摘要句放行登記的問題清單（空的才算過）；lines 傳入要核對的畫面文字，弄壞測試用改過的副本。 */
function summaryProblems(lines: Checked[], allow: Record<string, string>): string[] {
  const bad: string[] = [];
  const found = findAll(lines);
  for (const [summary, bodyAt] of Object.entries(allow)) {
    if (!/^(GUIDE_SHORT|TOC_KEYS)\//.test(summary)) bad.push(`${summary}：只有收合短句與目錄重點句可以登記摘要放行`);
    if (!sameCard(summary, bodyAt)) bad.push(`${summary}：指到的 ${bodyAt} 不在同一張卡（或同一區）`);
    const body = lines.find((l) => l.where === bodyAt && !l.noReverse);
    if (!body) {
      bad.push(`${summary}：找不到內文 ${bodyAt}`);
      continue;
    }
    const omits = found.filter((f) => f.l.where === summary);
    if (omits.length === 0) bad.push(`${summary}：已經沒有漏數字，請刪掉這行登記`);
    const shown = shownIds(body.text);
    for (const { o } of omits) {
      if (!shown.has(o.id)) bad.push(`${summary}：漏掉的「${o.raw}」（${o.id}），內文 ${bodyAt}「${body.text.slice(0, 30)}…」也沒寫`);
      else if (!body.cite.some((c) => normUrl(c.url) === normUrl(o.url) && meaningfulNums(c.q).some((m) => m.id === o.id)))
        bad.push(`${summary}：內文 ${bodyAt} 有「${o.id}」，但沒有引用同一個網址裡含這個數字的原文`);
    }
  }
  return bad;
}

/** 反向檢查報告模式：設環境變數 NUMBER_REVERSE_REPORT 為檔案路徑，跑一次就把全部違規寫到那個檔案。 */
const REPORT_PATH = process.env.NUMBER_REVERSE_REPORT;

/** 網站自己的範圍說明（沒有官方原文）：只有這幾句，都在追溯表明寫（外籍看護頁那句的用字是總監 11/18 改的，拿掉站內導向「下面」）。 */
const OWN_TEXTS = [
  "政府流程的天數不含仲介與來源國的作業時間，看護實際到家會更久。",
  "　特別照顧津貼、身心障礙證明相關補助、輔具補助、交通接送、長期照顧保險。",
];

/** 站內導向的字（研究者 11/18：介面不寫）：網站自己寫的範圍說明裡不能有。 */
const SELF_REF = ["下面", "下方", "上面", "上方", "看下面"];

describe("目標頁說明卡的出處", () => {
  it("每頁都有內容", () => {
    expect(pages.length).toBeGreaterThan(0);
    expect(allLines.length).toBeGreaterThan(5);
  });

  it("每句都有出處，每段原文都逐字出現在該網址的官方頁快照裡", () => {
    const bad: string[] = [];
    for (const l of allLines) {
      if (l.cite.length === 0 && !l.own) bad.push(`${l.where}：沒有出處`);
      if (l.cite.length > 0 && l.own) bad.push(`${l.where}：有原文就不要標成網站自己的說明`);
      for (const c of l.cite) {
        const sn = snaps.get(normUrl(c.url));
        if (!sn) bad.push(`${l.where}：沒有這個網址的快照 ${c.url}`);
        else if (!sn.flat.includes(strip(c.q))) bad.push(`${l.where}：快照 ${sn.file} 裡找不到「${c.q.slice(0, 30)}…」`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("沒有官方原文的句子，只有追溯表寫明是網站自己範圍說明的那幾句，而且裡面沒有數字", () => {
    const own = allLines.filter((l) => l.own);
    expect([...new Set(own.map((l) => l.text))].sort()).toEqual([...OWN_TEXTS].sort());
    for (const l of own) {
      expect(l.own, l.where).toMatch(/追溯表/);
      expect(numRuns(l.text), l.where).toEqual([]);
      expect(SELF_REF.filter((w) => l.text.includes(w)), l.where).toEqual([]);
    }
  });

  it("住宿式機構補助的兩句，錢與補助頁和找人照顧頁用的是同一個物件，文字與出處只有一份（追溯表第 14 項）", () => {
    const res = GUIDE_PAGES.residential.flatMap((s) => s.items).find((i) => i.id === "res-subsidy")!;
    const money = GUIDE_PAGES.money.flatMap((s) => s.items).find((i) => i.id === "residential-subsidy")!;
    expect(money.lines).toHaveLength(2);
    for (const l of money.lines) expect(res.lines.includes(l), l.text).toBe(true);
    expect(money.lines).toEqual([SUBSIDY_AFTER_MOVE_IN, SUBSIDY_AMOUNT_115]);
  });

  it("畫面文字與電話裡的數字都出現在它引用的原文裡", () => {
    const bad: string[] = [];
    for (const l of allLines) {
      const have = new Set(l.cite.flatMap((c) => quoteNums(c.q)));
      for (const n of numRuns(l.text)) if (!have.has(n)) bad.push(`${l.where}：「${n}」不在原文裡`);
    }
    expect(bad).toEqual([]);
  });

  it("原文裡有意義的數字（金額、百分比、天數、年齡、人數、電話等），畫面上一個都不能少；省略的要登記理由（ALLOW_OMIT），摘要句要同卡內文寫全（ALLOW_SUMMARY）", () => {
    const found = findAll(allLines);
    if (REPORT_PATH) {
      const lines = found.map(
        ({ l, o }, k) =>
          `${k + 1}. 頁面：${l.where.split("/")[0]}　位置：${l.where}\n   畫面：${l.text.slice(0, 40)}\n   原文缺的數字：${o.num}${o.unit}（${o.kind}，原文寫「${o.raw}」）　前後文：「${o.context}」\n   同一張卡的其他句有這個數字：${l.card ? (shownIds(l.card).has(o.id) ? "有" : "沒有") : "不適用（不是卡片內的句子）"}\n   原文網址：${o.url}`,
      );
      const byPage = new Map<string, number>();
      for (const { l } of found) byPage.set(l.where.split("/")[0], (byPage.get(l.where.split("/")[0]) ?? 0) + 1);
      // 參考：檢查了幾句、原文裡有幾個有意義的數字；以及原文有日期、畫面沒寫那個日期的句子（日期不算違規）
      const checkedLines = allLines.filter((l) => !l.noReverse && l.cite.length > 0);
      const numCount = checkedLines.reduce((n, l) => n + l.cite.reduce((k, c) => k + meaningfulNums(c.q).length, 0), 0);
      const dateOmits = checkedLines.flatMap((l) => {
        const shown = shownIds(`${l.text} | ${l.more ?? ""}`);
        return [...new Set(l.cite.flatMap((c) => datesIn(c.q)))]
          .filter((d) => !(d.match(/\d+/g) ?? []).every((x) => shown.has(x)))
          .map((d) => `   ${l.where}　畫面：${l.text.slice(0, 30)}　原文日期：${d.replace(/\s+/g, "")}`);
      });
      fs.writeFileSync(
        REPORT_PATH,
        `反向數字檢查報告（原文有、畫面沒有）\n總數：${found.length}\n按頁面：${[...byPage].map(([p, n]) => `${p} ${n}`).join("、")}\n檢查了 ${checkedLines.length} 句畫面文字，原文裡有意義的數字共 ${numCount} 個（同一句引用多段原文會重複算）。\n\n${lines.join("\n\n")}\n\n── 參考：原文有日期、畫面沒有完整寫出（日期不算違規，共 ${dateOmits.length} 句）──\n${dateOmits.join("\n")}\n`,
        "utf8",
      );
    }
    const unregistered = found
      .filter((f) => !(f.key in ALLOW_OMIT) && !(f.l.where in ALLOW_SUMMARY))
      .map((f) => `${f.key}：原文有「${f.o.raw}」（前後文「${f.o.context}」），畫面「${f.l.text.slice(0, 30)}…」沒有`);
    expect(unregistered).toEqual([]);
    // 摘要句放行：同卡內文要真的寫了那些數字
    expect(summaryProblems(allLines, ALLOW_SUMMARY)).toEqual([]);
    const live = new Set(found.map((f) => f.key));
    expect(Object.keys(ALLOW_OMIT).filter((k) => !live.has(k)), "登記了但已經沒有這個違規的行，請刪掉").toEqual([]);
    // 同一處不能兩邊都登記；登記理由不能空白，也不能停在首次掃描的暫時狀態
    expect(Object.keys(ALLOW_OMIT).filter((k) => k.split("｜")[0] in ALLOW_SUMMARY)).toEqual([]);
    for (const [k, why] of Object.entries(ALLOW_OMIT)) {
      expect(why.trim(), k).not.toBe("");
      expect(why, k).not.toMatch(/待總監審/);
    }
  });

  it("摘要句放行會抓到：把被指到的內文裡的數字拿掉、指到別張卡、或指到不存在的位置，都失敗", () => {
    // 先確認正常狀態沒有問題，弄壞後的失敗才是弄壞造成的
    expect(summaryProblems(allLines, ALLOW_SUMMARY)).toEqual([]);
    // (1) 內文拿掉數字：每一條放行各試一次，把內文裡摘要句漏掉的數字（連單位）換成「部分」（只在記憶體裡改）
    const found = findAll(allLines);
    for (const [summary, bodyAt] of Object.entries(ALLOW_SUMMARY)) {
      const o = found.find((f) => f.l.where === summary)!.o;
      const unitRe = o.unit === "月" ? "(?:個月|月)" : o.unit === "日" ? "(?:日|天)" : o.unit === "人" ? "(?:人|位|名)" : o.unit;
      const broken = allLines.map((l) =>
        l.where === bodyAt
          ? { ...l, text: nfkc(l.text).replace(/(?<=\d),(?=\d{3}(?!\d))/g, "").replace(new RegExp(`(?<![\\d.])${o.num.replace(".", "\\.")}\\s*(${unitRe})`, "g"), "部分$1") }
          : l,
      );
      const before = allLines.find((l) => l.where === bodyAt)!.text;
      expect(broken.find((l) => l.where === bodyAt)!.text, `${bodyAt} 沒有改到`).not.toBe(before);
      expect(summaryProblems(broken, ALLOW_SUMMARY).join("\n"), `${summary} 的內文拿掉 ${o.id} 沒被抓到`).toContain(`${summary}：漏掉的`);
    }
    // (2) 指到別張卡（數字其實有寫，但不是同一張卡）
    expect(summaryProblems(allLines, { "GUIDE_SHORT/nt-banqiao": "support/nt-xinzhuang/lines[0]" }).join("\n")).toContain("不在同一張卡");
    // (3) 指到不存在的位置
    expect(summaryProblems(allLines, { "GUIDE_SHORT/nt-banqiao": "support/nt-banqiao/lines[9]" }).join("\n")).toContain("找不到內文");
    // (4) 摘要句沒有漏數字還登記
    expect(summaryProblems(allLines, { "GUIDE_SHORT/youth": "support/youth/lines[0]" }).join("\n")).toContain("已經沒有漏數字");
  });

  it("反向檢查會抓到：把原文的百分比或金額從畫面文字拿掉就失敗，換成「部分」也一樣", () => {
    const cite = [{ url: "https://example.test/", q: "雇主得向仲介公司請求退還50%介紹費，並於三個月內提出申請；每月補助5,000元，洽 1955 專線。" }];
    // 完整保留：沒有違規
    expect(findOmissions("可請求退還50%介紹費，三個月內提出申請；每月補助5,000元，洽 1955 專線。", undefined, cite)).toEqual([]);
    // 原文的 50% 被改寫成「部分」
    expect(findOmissions("可請求退還部分介紹費，三個月內提出申請；每月補助5,000元，洽 1955 專線。", undefined, cite).map((o) => o.id)).toEqual(["50%"]);
    // 金額、期間、電話各拿掉一個
    expect(findOmissions("可請求退還50%介紹費，並在期限內提出申請；補助金額依規定，洽專線。", undefined, cite).map((o) => o.id).sort()).toEqual(["1955", "3月", "5000元"]);
    // 同一張卡的電話按鈕上有號碼，算畫面上有
    expect(findOmissions("可請求退還50%介紹費，三個月內提出申請；每月補助5,000元。", "1955 勞動部諮詢專線 1955", cite)).toEqual([]);
    // 法條條號、日期戳記、版次不算：原文有、畫面沒有也不報
    const noise = [{ url: "https://example.test/", q: "依第3條第2項規定，115年3月9日公告，115.3.9 版，發布日期2026-11-21。" }];
    expect(findOmissions("依規定辦理。", undefined, noise)).toEqual([]);
  });

  it("國字數字的範圍寫法不誤報：畫面寫「一至二人」「一、二人」「1~2 人」，和原文「一~二人」算同一件事", () => {
    const cite = [{ url: "https://example.test/", q: "邀請二親等內親屬至少一~二人，一起參與。" }];
    for (const shown of ["請邀請二親等內的親屬至少一至二人一起來。", "親屬一、二人一起來。", "親屬至少 1~2 人一起來。"])
      expect(findOmissions(shown, undefined, cite).map((o) => o.id), shown).toEqual([]);
    // 真的只剩二親等、沒寫人數，兩個數字都要報
    expect(findOmissions("請邀請二親等內的親屬一起來。", undefined, cite).map((o) => o.id).sort()).toEqual(["1人", "2人"]);
  });

  it("數字要連單位一起對上：原文「三個月內最多 3 次」，畫面只寫「最多 3 次」要報漏掉 3 個月", () => {
    const cite = [{ url: "https://example.test/", q: "三個月內最多3次，每次50分鐘。" }];
    expect(findOmissions("最多 3 次，每次 50 分鐘。", undefined, cite).map((o) => o.id)).toEqual(["3月"]);
    // 畫面寫成「3 個月」「三個月」都算有；單位寫法等價（月＝個月、天＝日、週＝周＝星期、人＝位＝名）
    expect(findOmissions("3 個月內最多 3 次，每次 50 分鐘。", undefined, cite)).toEqual([]);
    expect(findOmissions("三個月內最多三次，每次五十分鐘。", undefined, cite)).toEqual([]);
    const days = [{ url: "https://example.test/", q: "收到通知後3日內，每週2次，最多5人。" }];
    expect(findOmissions("收到通知後 3 天內，每星期 2 次，最多 5 位。", undefined, days)).toEqual([]);
    // 數字對、單位錯也要報：原文 3 日，畫面寫成 3 次
    expect(findOmissions("收到通知後 3 次，每週 2 次，最多 5 人。", undefined, days).map((o) => o.id)).toEqual(["3日"]);
    // 電話與專線只比數字，不看單位
    expect(findOmissions("請撥 1955", undefined, [{ url: "https://example.test/", q: "撥打 1955 專線" }])).toEqual([]);
  });

  it("專線短碼後面緊接單位是數量不是電話：原文「110元」畫面「110次」要報；「撥 110」「1957 週一至週五」仍是電話", () => {
    const q = (s: string) => [{ url: "https://example.test/", q: s }];
    expect(findOmissions("每次補助 110 次。", undefined, q("每次補助110元。")).map((o) => o.id)).toEqual(["110元"]);
    expect(findOmissions("每次補助 110 元。", undefined, q("每次補助110元。"))).toEqual([]);
    expect(findOmissions("1966 次", undefined, q("1966元")).map((o) => o.id)).toEqual(["1966元"]);
    // 兩邊空白寫法不同也要對得上（「113 年度」與「113年度」，113 同時是專線短碼）
    expect(findOmissions("與 113 年度考核。", undefined, q("113年度考核。"))).toEqual([]);
    expect(findOmissions("與113年度考核。", undefined, q("113 年度考核。"))).toEqual([]);
    // 電話本身：沒寫號碼要報電話（沒有單位），寫了就算有
    expect(findOmissions("請報案。", undefined, q("撥打110報案")).map((o) => o.id)).toEqual(["110"]);
    expect(findOmissions("請撥 110。", undefined, q("撥打110報案"))).toEqual([]);
    // 電話後面接服務時間：號碼還是電話，不會被當成「1957 週」
    expect(findOmissions("請洽專線。", undefined, q("福利諮詢專線 1957 週一至週五")).map((o) => o.id)).toEqual(["1957"]);
  });

  it("單獨的「月」可以當期間，日期不算：原文「三個月內」畫面「3月內」不報；「115年12月31日」「6月底」「每年12月」不產生期間", () => {
    const q = (s: string) => [{ url: "https://example.test/", q: s }];
    expect(findOmissions("3月內提出申請。", undefined, q("三個月內提出申請。"))).toEqual([]);
    expect(findOmissions("三月內提出申請。", undefined, q("3個月內提出申請。"))).toEqual([]);
    expect(findOmissions("提出申請。", undefined, q("3月內提出申請。")).map((o) => o.id)).toEqual(["3月"]);
    expect(findOmissions("年滿 6 個月。", undefined, q("滿6月。"))).toEqual([]);
    for (const date of ["方案到115年12月31日止。", "每年6月底前申請。", "每年12月受理。", "115年12月公告。", "12月31日截止。"])
      expect(findOmissions("依規定辦理。", undefined, q(date)), date).toEqual([]);
  });

  it("用真實內容試一次：把畫面上某句的金額或百分比拿掉（只在記憶體裡改），反向檢查會抓到", () => {
    const isMoney = (m: { raw: string; num: string }) => /%|元|萬/.test(m.raw) && /^\d+$/.test(m.num);
    // 找一句畫面文字：原文有金額或百分比、畫面現在也有、而且現在沒有任何違規
    const target = allLines.find(
      (l) =>
        !l.noReverse &&
        l.cite.length > 0 &&
        findOmissions(l.text, l.more, l.cite).length === 0 &&
        l.cite.some((c) => meaningfulNums(c.q).some((m) => isMoney(m) && shownIds(l.text).has(m.id))),
    );
    expect(target, "找不到可以拿來試的句子").toBeDefined();
    const money = target!.cite.flatMap((c) => meaningfulNums(c.q)).find((m) => isMoney(m) && shownIds(target!.text).has(m.id))!;
    // 畫面上的那個數字換成「部分」（先去掉千分位逗號，數字前後不能黏著別的數字）
    const plain = nfkc(target!.text).replace(/(?<=\d),(?=\d{3}(?!\d))/g, "");
    const broken = plain.replace(new RegExp(`(?<!\\d)${money.num}(?!\\d)`, "g"), "部分");
    expect(broken).not.toBe(plain);
    expect(findOmissions(broken, target!.more, target!.cite).map((o) => o.id), `${target!.where} 拿掉 ${money.num} 後沒被抓到`).toContain(money.id);
    // 這個違規沒有登記在 ALLOW_OMIT，所以主檢查會因此失敗
    expect(`${target!.where}｜${money.id}` in ALLOW_OMIT).toBe(false);
  });

  it("連到官方頁的按鈕字樣裡的數字，出現在那個網址的快照裡（例如「115 年 6 月底」名單）", () => {
    const bad: string[] = [];
    for (const { page, item } of allItems)
      for (const l of item.links ?? []) {
        const nums = numRuns(l.label);
        if (nums.length === 0) continue;
        const sn = snaps.get(normUrl(l.url));
        if (!sn) bad.push(`${page}/${item.id}：連結「${l.label}」有數字，要有快照`);
        else for (const n of nums) if (!numRuns(sn.flat).includes(n)) bad.push(`${page}/${item.id}：連結「${l.label}」的「${n}」不在快照裡`);
      }
    expect(bad).toEqual([]);
  });

  it("畫面文字不寫「長輩」", () => {
    const texts = [
      ...pages.flatMap(([, sections]) =>
        sections.flatMap((s) => [s.title, s.note?.text ?? "", ...s.items.flatMap((i) => [i.title, ...i.lines.flatMap((l) => [l.text, l.step ?? ""])])]),
      ),
      ...allLines.map((l) => l.text),
    ];
    expect(texts.filter((t) => t.includes("長輩"))).toEqual([]);
  });

  it("收合短句指到的卡都存在，卡的 id 在各頁之間不重複", () => {
    const ids = allItems.map((x) => x.item.id);
    expect(ids.filter((id, k) => ids.indexOf(id) !== k)).toEqual([]);
    expect(Object.keys(GUIDE_SHORT).filter((id) => !ids.includes(id))).toEqual([]);
  });

  it("推薦卡設定指到的卡存在於那一區，而且在那個縣市看得到", () => {
    const bad: string[] = [];
    for (const [page, secs] of Object.entries(GUIDE_REC)) {
      const sections = GUIDE_PAGES[page];
      if (!sections) {
        bad.push(`${page}：沒有這一頁`);
        continue;
      }
      for (const [sid, byCity] of Object.entries(secs)) {
        const s = sections.find((x) => x.id === sid);
        if (!s) {
          bad.push(`${page}/${sid}：沒有這一區`);
          continue;
        }
        for (const city of Object.keys(byCity) as CityChoice[])
          for (const id of recIds(page, sid, city)) {
            if (!itemsFor(s, city).some((i) => i.id === id)) bad.push(`${page}/${sid}/${city}：${id} 不在這區或這個縣市看不到`);
          }
      }
    }
    expect(bad).toEqual([]);
  });

  it("推薦卡：沒指定就用第一張；縣市還沒讀到時不挑縣市限定的卡", () => {
    const counsel = GUIDE_PAGES.support.find((s) => s.id === "counsel")!;
    expect(recItem("support", counsel, "taipei", itemsFor(counsel, "taipei"))?.id).toBe("tp-counsel");
    const pre = recItem("support", counsel, null, itemsFor(counsel, null));
    expect(pre?.scope).toBe("all");
    const who = GUIDE_PAGES.foreign.find((s) => s.id === "who")!;
    expect(recItem("foreign", who, "taipei", itemsFor(who, "taipei"))?.id).toBe(itemsFor(who, "taipei")[0].id);
  });

  it("心理支持頁第一區：三個縣市都同時直接展開家庭照顧者關懷專線與安心專線 1925（追溯表第 24 項）", () => {
    const call = GUIDE_PAGES.support.find((s) => s.id === "call")!;
    for (const city of ["taipei", "newtaipei", "other"] as const)
      expect(recItems("support", call, city, itemsFor(call, city)).map((i) => i.id), city).toEqual(["caregiver-line", "line-1925"]);
    // 縣市還沒讀到（伺服器第一次畫面）時先展開第一張，讀到縣市後兩張一起展開
    expect(recItems("support", call, null, itemsFor(call, null)).map((i) => i.id)).toEqual(["caregiver-line"]);
  });

  it("新北「找心理師面對面談」推薦社區心理衛生中心，15-45 歲方案收進其他選擇（追溯表第 27 項）", () => {
    const counsel = GUIDE_PAGES.support.find((s) => s.id === "counsel")!;
    expect(recItems("support", counsel, "newtaipei", itemsFor(counsel, "newtaipei")).map((i) => i.id)).toEqual(["nt-center"]);
    expect(recItems("support", counsel, "other", itemsFor(counsel, "other")).map((i) => i.id)).toEqual(["youth"]);
  });

  it("每一頁在臺北市、新北市、其他縣市都看得到至少一張卡", () => {
    for (const [page, sections] of pages) {
      for (const city of ["taipei", "newtaipei", "other"] as const) {
        expect(sections.flatMap((s) => itemsFor(s, city)).length, `${page}／${city}`).toBeGreaterThan(0);
      }
    }
  });

  it("卡片可以指定幾個縣市：預防走失頁的報案規定給新北與其他縣市看，臺北看臺北的步驟", () => {
    const lost = GUIDE_PAGES.wandering.find((s) => s.id === "lost")!;
    expect(itemsFor(lost, "taipei").map((i) => i.id)).toEqual(["lost-taipei"]);
    expect(itemsFor(lost, "newtaipei").map((i) => i.id)).toEqual(["lost-report"]);
    expect(itemsFor(lost, "other").map((i) => i.id)).toEqual(["lost-report"]);
    expect(itemsFor(lost, null)).toEqual([]);
  });

  it("數字比對函式本身會抓到不一致（檢查器先對已知會錯的樣本試一次）", () => {
    expect(numRuns("(02)2720-8889 轉 1865")).toEqual(["0227208889", "1865"]);
    expect(numRuns("每月 5,000 元")).toEqual(["5000"]);
    const quote = new Set(numRuns("聲請費用新臺幣1,500元"));
    expect(numRuns("聲請費 1,000 元").every((n) => quote.has(n))).toBe(false);
  });

  it("國字數字只認後面接單位的寫法：「三個月內」算 3，「三方合意」不算", () => {
    expect(quoteNums("服務結束日起三個月內提出申請")).toContain("3");
    expect(quoteNums("二十四小時")).toContain("24");
    expect(quoteNums("三方合意")).toEqual([]);
    expect(cjkToInt("十二")).toBe(12);
    expect(cjkToInt("十")).toBe(10);
    // 原文寫三個月，畫面寫成 6 個月會被抓到
    expect(new Set(quoteNums("三個月內提出申請")).has("6")).toBe(false);
  });
});
