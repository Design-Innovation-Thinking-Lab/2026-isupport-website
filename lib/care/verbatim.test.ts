import { describe, expect, it } from "vitest";
import { CALC_TEXT } from "./calc";
import { GLOSS } from "./glossary";
import { QS, SKIP_Q, SUM } from "./questions";
import { IDENT_NOTE, IDENT_OPTS, LTC_RATES } from "./rates";
import { RESULTS } from "./results";
import { REVISIONS, SOURCE_FIXES, sameCite } from "./revisions";
import { CITES, SERVICES } from "./services";
import { collectStrings, findNotVerbatim, readPrototype, toFamilyText } from "./prototype-source";

// 逐字比對：SERVICES、RESULTS、QS（題目）、CITES、GLOSS 裡每一個字串值（長度 6 個字以上），
// 都要逐字出現在 care-entry-v2 與 care-list 兩份原型原始碼其中一份裡。
// 文字、數字、電話、網址一個字都不能改、不能補、不能意譯。
// 唯一的例外：研究者 2026-11-09 決定全站給照顧者看的「長輩」改成「家人」。
// 做法：把原型原始碼也做「長輩→家人」再比，所以資料只能和原型差在這兩個字；官方引文 CITES 不改，照原本的原始碼比。
const SOURCE_RAW = readPrototype("care-entry-v2") + "\n" + readPrototype("care-list");
const SOURCE = toFamilyText(SOURCE_RAW);

/**
 * 整句不會出現在原始碼裡的字串：原型用 + 把幾段接起來（NTPC_FIRST、NTPC_UNIT、"打給" + 單位名稱）。
 * 每一條寫出各段；資料的字串必須等於各段接起來，每一段都要逐字出現在原型裡。新增這類字串要在這裡列出路徑與各段。
 */
const NTPC_FIRST = "可以線上申請，也可以打 1966，或親洽區公所、衛生所、長照分站、醫院出院準備服務單位。";
const NTPC_UNIT = "https://www.careyou.ntpc.gov.tw/w/agecare/unit";
const NTPC_HOME_GROUP = "提出新北市長照申請，服務種類選「照顧服務(居家服務/日間照顧/家庭托顧)」。";
const EXPECTED_COMPOSED: Record<string, string[]> = {
  "SERVICES[0].city.newtaipei.step1": [NTPC_HOME_GROUP, NTPC_FIRST],
  "SERVICES[1].city.newtaipei.step1": [NTPC_HOME_GROUP, NTPC_FIRST],
  "SERVICES[2].city.newtaipei.step1": [NTPC_HOME_GROUP, NTPC_FIRST],
  "SERVICES[2].city.newtaipei.more[1]": ["托顧單位名冊：", NTPC_UNIT],
  "SERVICES[3].city.newtaipei.step1": ["提出新北市長照申請，服務種類選「喘息服務」。", NTPC_FIRST],
  "SERVICES[6].city.newtaipei.step1": [
    "先提出新北市長照申請，服務種類選「交通接送」。",
    NTPC_FIRST,
    "長照需要等級 2 級以上通過後，用預約網站 https://www.ntpc.ltc-car.org/ 預約。",
  ],
  "SERVICES[15].city.newtaipei.more[1]": ["由醫師開立長期照護醫師意見書。服務單位見特約單位名冊：", NTPC_UNIT],
  // 錢與補助頁的試算勾選：原型是 `（額度是一般的 ${R.foreignQuotaPct}%）`，比例取自 LTC_RATES.foreignQuotaPct
  "CALC_TEXT.foreign": ["家裡有聘外籍看護（額度是一般的 ", String(LTC_RATES.foreignQuotaPct), "%）"],
  "RESULTS.4.city.taipei.cta.label": ["打給", "共照中心"],
  "RESULTS.4.city.newtaipei.cta.label": ["打給", "共照中心"],
  "RESULTS.10.city.taipei.cta.label": ["打給", "共照中心"],
  "RESULTS.10.city.newtaipei.cta.label": ["打給", "共照中心"],
};

const QUESTIONS = { QS, SUM, SKIP_Q };
/** 官方引文：不套用「長輩→家人」，照原本的原始碼比 */
const OFFICIAL = new Set(["CITES"]);
/** 補助試算的畫面文字：身分選項、身分說明、試算出處（rates.ts），以及 calc.ts 的 CALC_TEXT */
const RATES_TEXT = { IDENT_OPTS, IDENT_NOTE, source: LTC_RATES.source };
const DATA: Record<string, unknown> = { SERVICES, RESULTS, QUESTIONS, CITES, GLOSS, RATES_TEXT, CALC_TEXT };
const sourceFor = (name: string) => (OFFICIAL.has(name) ? SOURCE_RAW : SOURCE);

/**
 * 研究者 2026-11-18 核准的追溯表改版句子（revisions.ts）在資料裡的路徑 → 句子。
 * 這些句子和凍結原型不同，改由 guides.test.ts 核對官方原文；這裡只放行剛好這幾個位置、而且字串要和 revisions.ts 完全相同。
 * 找不到位置的句子記在 unplaced，測試會列出來。
 */
function revisedPaths(): { paths: Map<string, string>; unplaced: string[] } {
  const paths = new Map<string, string>();
  const unplaced: string[] = [];
  for (const r of REVISIONS) {
    if ("path" in r.at) {
      paths.set(r.at.path, r.text);
      continue;
    }
    const at = r.at;
    const i = SERVICES.findIndex((s) => s.id === at.svc);
    const svc = SERVICES[i];
    const spots: Array<[string, readonly string[] | undefined]> =
      at.cities === "all"
        ? [[`SERVICES[${i}].${at.field}`, at.field === "whatMore" ? svc?.whatMore : undefined]]
        : at.cities.map((c) => [`SERVICES[${i}].city.${c}.${at.field}`, svc?.city[c][at.field]] as [string, readonly string[] | undefined]);
    for (const [base, arr] of spots) {
      const k = arr?.indexOf(r.text) ?? -1;
      if (k < 0) unplaced.push(`${base}：找不到「${r.text}」`);
      else paths.set(`${base}[${k}]`, r.text);
    }
  }
  // 2026-12-04 官方出處監測的修正（revisions.ts 的 SOURCE_FIXES）：欄位文字與逐欄出處和凍結原型不同的位置
  for (const fx of SOURCE_FIXES) {
    const i = SERVICES.findIndex((s) => s.id === fx.svc);
    if (fx.field) {
      const base = `SERVICES[${i}].city.${fx.city}.${fx.field.name}`;
      if (SERVICES[i]?.city[fx.city][fx.field.name] === fx.field.now) paths.set(base, fx.field.now);
      else unplaced.push(`${base}：找不到「${fx.field.now}」`);
    }
    if (fx.phone) {
      const base = `SERVICES[${i}].city.${fx.city}.phones[${fx.phone.index}].n`;
      if (SERVICES[i]?.city[fx.city].phones?.[fx.phone.index]?.n === fx.phone.now) paths.set(base, fx.phone.now);
      else unplaced.push(`${base}：找不到「${fx.phone.now}」`);
    }
    for (const { was, now } of fx.cites)
      for (const n of now) {
        const k = CITES[fx.city][fx.svc].findIndex((x) => sameCite(x, n));
        if (k < 0) {
          unplaced.push(`CITES.${fx.city}.${fx.svc}：找不到「${n.quote}」`);
          continue;
        }
        const base = `CITES.${fx.city}.${fx.svc}[${k}]`;
        if (n.url !== was.url) paths.set(`${base}.url`, n.url);
        if (n.quote !== was.quote) paths.set(`${base}.quote`, n.quote);
      }
  }
  return { paths, unplaced };
}
const REVISED = revisedPaths();

describe("文字逐字出自原型原始碼", () => {
  for (const [name, value] of Object.entries(DATA)) {
    it(`${name} 每一個長度 6 個字以上的字串都逐字出現在原型裡（長輩換成家人以外不能有差別；追溯表改版的位置除外）`, () => {
      const entries = collectStrings(value, name).filter(([p, s]) => REVISED.paths.get(p) !== s);
      expect(entries.length).toBeGreaterThan(10);
      const { missing } = findNotVerbatim(entries, sourceFor(name), EXPECTED_COMPOSED);
      expect(missing, "原型裡找不到這些字串").toEqual([]);
    });
  }

  it("和原型不同的字串，就是 revisions.ts 列的追溯表改版句子，不多不少；每一句都放在資料裡它說的位置", () => {
    expect(REVISED.unplaced).toEqual([]);
    const all = Object.entries(DATA).flatMap(([name, value]) => collectStrings(value, name).map(([p, s]) => [p, s, name] as const));
    const notInPrototype = all.filter(([p, s, name]) => findNotVerbatim([[p, s]], sourceFor(name), EXPECTED_COMPOSED).missing.length > 0).map(([p]) => p);
    // 改版位置的字串：長度 6 字以上、原型裡沒有的，剛好就是改版清單（短於 6 字或原型剛好有同一句的不算）
    const expected = [...REVISED.paths.entries()]
      .filter(([p, s]) => s.length >= 6 && !SOURCE.includes(s) && all.some(([q]) => q === p))
      .map(([p]) => p);
    expect([...notInPrototype].sort()).toEqual(expected.sort());
    // 改版清單的每一個位置，資料裡的字串和 revisions.ts 完全相同
    const at = new Map(all.map(([p, s]) => [p, s]));
    for (const [p, s] of REVISED.paths) expect(at.get(p), p).toBe(s);
  });

  it("靠分段才過的字串，就是 EXPECTED_COMPOSED 列的那幾條，不多不少", () => {
    const all = Object.entries(DATA).flatMap(([name, value]) => collectStrings(value, name).map(([p, s]) => [p, s, name] as const));
    const composed = all.flatMap(([p, s, name]) => findNotVerbatim([[p, s]], sourceFor(name), EXPECTED_COMPOSED).composed);
    expect([...composed].sort()).toEqual(Object.keys(EXPECTED_COMPOSED).sort());
  });

  it("給照顧者看的文字沒有漏換的「長輩」（只有官方引文 CITES 可以留）", () => {
    for (const [name, value] of Object.entries(DATA))
      if (!OFFICIAL.has(name)) expect(collectStrings(value, name).filter(([, s]) => s.includes("長輩")), name).toEqual([]);
  });
});

describe("逐字比對本身會抓到錯字（對照組）", () => {
  const home = SERVICES.find((s) => s.id === "home_care")!;
  const step1 = home.city.taipei.step1!;
  const swapOne = (s: string, from: string, to: string) => {
    expect(s).toContain(from);
    return s.replace(from, to);
  };

  it("原文沒改的時候，這句找得到", () => {
    expect(findNotVerbatim([["x", step1]], SOURCE).missing).toEqual([]);
  });
  it("服務的 step1 改錯一個字，會被抓到", () => {
    const bad = swapOne(step1, "勾選", "勾先");
    expect(findNotVerbatim([["x", bad]], SOURCE).missing).toHaveLength(1);
  });
  it("電話改錯一個數字，會被抓到", () => {
    const phone = SERVICES.find((s) => s.id === "foreign_carer")!.city.taipei.phones![0].note!;
    const bad = swapOne(phone, "2720-8889", "2720-8880");
    expect(findNotVerbatim([["x", bad]], SOURCE).missing).toHaveLength(1);
  });
  it("結果頁的說明句改錯一個字，會被抓到", () => {
    const lead = RESULTS[1].lead as string;
    expect(findNotVerbatim([["x", lead]], SOURCE).missing).toEqual([]);
    expect(findNotVerbatim([["x", lead.replace("個管師", "個案師")]], SOURCE).missing).toHaveLength(1);
  });
  it("官方引文改錯一個字，會被抓到", () => {
    const quote = CITES.taipei.home_care[0].quote;
    expect(findNotVerbatim([["x", quote]], SOURCE_RAW).missing).toEqual([]);
    expect(findNotVerbatim([["x", quote.replace("到家中", "到府中")]], SOURCE_RAW).missing).toHaveLength(1);
  });
  it("判斷題的題目改錯一個字，會被抓到；只把「長輩」換成「家人」不算錯", () => {
    const title = QS.life.title;
    expect(title).toContain("家人");
    expect(findNotVerbatim([["x", title]], SOURCE).missing).toEqual([]);
    expect(findNotVerbatim([["x", title.replace("上廁所", "如廁")]], SOURCE).missing).toHaveLength(1);
    expect(findNotVerbatim([["x", title.replace("家人", "親人")]], SOURCE).missing).toHaveLength(1);
  });
  it("「家人」只能出現在原型寫「長輩」或「家人」的地方：多一個家人會被抓到", () => {
    const lead = RESULTS[5].lead as string;
    expect(lead).toContain("家人");
    expect(findNotVerbatim([["x", lead]], SOURCE).missing).toEqual([]);
    expect(findNotVerbatim([["x", lead.replace("說明", "說明給家人")]], SOURCE).missing).toHaveLength(1);
  });
  it("分段的例外只開給 EXPECTED_COMPOSED 列的路徑；沒列的字串不能靠分段過關，各段接起來和資料不同也不行", () => {
    const composed = NTPC_HOME_GROUP + NTPC_FIRST;
    expect(findNotVerbatim([["a", composed]], SOURCE).missing).toHaveLength(1);
    expect(findNotVerbatim([["a", composed]], SOURCE, { a: [NTPC_HOME_GROUP, NTPC_FIRST] }).composed).toEqual(["a"]);
    expect(findNotVerbatim([["a", composed + "多一句"]], SOURCE, { a: [NTPC_HOME_GROUP, NTPC_FIRST] }).missing).toHaveLength(1);
    const wrongPiece = NTPC_FIRST.replace("衛生所", "衛生室");
    expect(findNotVerbatim([["a", NTPC_HOME_GROUP + wrongPiece]], SOURCE, { a: [NTPC_HOME_GROUP, wrongPiece] }).missing).toHaveLength(1);
  });
});
