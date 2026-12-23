import { describe, expect, it } from "vitest";
import { copay, identPct, IDENT_OPTS, LEVELS, LTC_RATES, money, quotaOf, rangeText } from "./rates";
import { loadPrototype } from "./prototype-source";
import type { Ident } from "./types";

// 案例照 docs/prototypes/care-list/checks/check_calc_1108.mjs。
// DRAFT 是草稿表格的數字，測試這邊獨立寫一份（不從 rates.ts 取），用來比對 LTC_RATES 與算出來的結果。
const DRAFT = {
  quota: { 2: 10020, 3: 15460, 4: 18580, 5: 24100, 6: 28070, 7: 32090, 8: 36180 } as Record<number, number>, // 表 2-1
  dayGeneral: { 2: 108, 3: 134, 4: 147, 5: 167, 6: 180, 7: 193, 8: 205 } as Record<number, number>, // 日間照顧「一般戶自付」
  familyGeneral: { 2: 100, 3: 121, 4: 125, 5: 140, 6: 153, 7: 156, 8: 166 } as Record<number, number>, // 家庭托顧
  dayMid: { 2: 33, 8: 64 } as Record<number, number>, // 第二類 5%：2 級 33 元，8 級 64 元
};

describe("LTC_RATES 的數字與草稿相同", () => {
  it("每月額度（表 2-1）、自付比例 16／5／0、外看家庭 30%", () => {
    for (const n of LEVELS) expect(LTC_RATES.quota[n]).toBe(DRAFT.quota[n]);
    expect(LTC_RATES.copayPct).toEqual({ class1: 0, class2: 5, class3: 16 });
    expect(LTC_RATES.foreignQuotaPct).toBe(30);
  });
  it("日照、家托的全日單價（表 2-4）", () => {
    expect(LTC_RATES.dayFull).toEqual({ 2: 675, 3: 840, 4: 920, 5: 1045, 6: 1130, 7: 1210, 8: 1285 });
    expect(LTC_RATES.familyFull).toEqual({ 2: 625, 3: 760, 4: 785, 5: 880, 6: 960, 7: 980, 8: 1040 });
  });
  it("居家常用項目（表 2-5）：BA01 260、BA05 310、BA07 325、BA14 685", () => {
    expect(LTC_RATES.home.map((x) => [x[0], x[2]])).toEqual([["BA01", 260], ["BA05", 310], ["BA07", 325], ["BA14", 685]]);
  });
  it("註明出處「長照服務細項草稿表 2-x；之後改讀 data/collection/tables/」", () => {
    expect(LTC_RATES.source).toContain("長照服務細項草稿表 2-x");
    expect(LTC_RATES.source).toContain("data/collection/tables/");
  });
  it("經濟身分選項：不知道、第一類、第二類、一般戶", () => {
    expect(IDENT_OPTS.map((o) => o[0])).toEqual(["unknown", "class1", "class2", "class3"]);
  });
});

describe("自付金額", () => {
  it("小數點後無條件捨去：1045×16%＝167.2→167；675×16%＝108；260×16%＝41.6→41；685×16%＝109.6→109；840×5%＝42", () => {
    expect(copay(1045, "class3")).toBe(167);
    expect(copay(675, "class3")).toBe(108);
    expect(copay(260, "class3")).toBe(41);
    expect(copay(685, "class3")).toBe(109);
    expect(copay(840, "class2")).toBe(42);
  });
  it("不知道身分就用一般戶計算", () => {
    expect(identPct("unknown")).toBe(16);
    expect(copay(840, "unknown")).toBe(copay(840, "class3"));
  });
  it("第一類自付都是 0 元", () => {
    for (const n of LEVELS) expect(copay(LTC_RATES.dayFull[n], "class1")).toBe(0);
    for (const [, , price] of LTC_RATES.home) expect(copay(price, "class1")).toBe(0);
  });
  it("一般戶各等級的日照、家托全日自付與草稿相同（7 個等級）", () => {
    for (const n of LEVELS) {
      expect(copay(LTC_RATES.dayFull[n], "class3")).toBe(DRAFT.dayGeneral[n]);
      expect(copay(LTC_RATES.familyFull[n], "class3")).toBe(DRAFT.familyGeneral[n]);
    }
  });
  it("第二類：2 級日照全日 33 元、8 級 64 元", () => {
    expect(copay(LTC_RATES.dayFull[2], "class2")).toBe(DRAFT.dayMid[2]);
    expect(copay(LTC_RATES.dayFull[8], "class2")).toBe(DRAFT.dayMid[8]);
  });
  it("算例：一般戶 3 級日照全日 134 元、家托 121 元；居家協助沐浴 52 元、餐食 49 元、基本身體清潔 41 元、陪同就醫 109 元", () => {
    expect(copay(LTC_RATES.dayFull[3], "class3")).toBe(134);
    expect(copay(LTC_RATES.familyFull[3], "class3")).toBe(121);
    const home = Object.fromEntries(LTC_RATES.home.map(([code, , price]) => [code, copay(price, "class3")]));
    expect(home).toEqual({ BA07: 52, BA05: 49, BA01: 41, BA14: 109 });
  });
  it("所有金額沒有小數點", () => {
    for (const ident of ["unknown", "class1", "class2", "class3"] as Ident[])
      for (const n of LEVELS) {
        expect(Number.isInteger(copay(LTC_RATES.dayFull[n], ident))).toBe(true);
        expect(Number.isInteger(copay(LTC_RATES.familyFull[n], ident))).toBe(true);
      }
  });
});

describe("每月額度", () => {
  it("沒有外籍看護：3 級 15,460 元、5 級 24,100 元", () => {
    expect(quotaOf(3, false)).toBe(15460);
    expect(quotaOf(5, false)).toBe(24100);
  });
  it("外籍看護家庭是 30%：5 級 7,230 元、8 級 10,854 元", () => {
    expect(quotaOf(5, true)).toBe(7230);
    expect(quotaOf(8, true)).toBe(10854);
  });
  it("各等級額度與草稿相同", () => {
    for (const n of LEVELS) expect(quotaOf(n, false)).toBe(DRAFT.quota[n]);
  });
});

describe("文字格式", () => {
  it("千分位與範圍", () => {
    expect(money(15460)).toBe("15,460");
    expect(money(999)).toBe("999");
    expect(rangeText([108, 134, 205])).toBe("108～205 元");
  });
});

describe("與原型 care-entry-v2 的函式逐項一致", () => {
  it("copay、quotaOf、identPct、money、rangeText", () => {
    const { run } = loadPrototype();
    const pCopay = run<(p: number, i: string) => number>("copay");
    const pQuota = run<(l: number, f: boolean) => number>("quotaOf");
    const pPct = run<(i: string) => number>("identPct");
    const pMoney = run<(n: number) => string>("money");
    const pRange = run<(a: number[]) => string>("rangeText");
    for (const ident of ["unknown", "class1", "class2", "class3"] as Ident[]) {
      expect(identPct(ident)).toBe(pPct(ident));
      for (const n of LEVELS) {
        for (const price of [LTC_RATES.dayFull[n], LTC_RATES.familyFull[n]]) expect(copay(price, ident)).toBe(pCopay(price, ident));
      }
      for (const [, , price] of LTC_RATES.home) expect(copay(price, ident)).toBe(pCopay(price, ident));
    }
    for (const n of LEVELS) for (const f of [true, false]) expect(quotaOf(n, f)).toBe(pQuota(n, f));
    for (const n of [0, 5, 999, 1000, 10020, 1234567]) expect(money(n)).toBe(pMoney(n));
    expect(rangeText(LEVELS.map((l) => quotaOf(l, true)))).toBe(pRange(LEVELS.map((l) => quotaOf(l, true))));
  });
  it("LTC_RATES 整份與原型相同", () => {
    const { run } = loadPrototype();
    expect(JSON.parse(JSON.stringify(LTC_RATES))).toEqual(JSON.parse(JSON.stringify(run("LTC_RATES"))));
  });
});
