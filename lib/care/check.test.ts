import { describe, expect, it } from "vitest";
import { askedQuestions, dxPrefilled, nextUnasked, parseFrom, parseResultId, pruneAnswers, resultOf, summaryItems, toFlow, withRegion, type CheckAnswers } from "./check";
import { DX_FROM_HOME, QS } from "./questions";
import { applyAction, CITY_CHOICES, getResultOther, OTHER_CITY_NOTE } from "./region";
import { getResult, textToPlain } from "./results";
import { CITY, NTPC_APPLY, LTC_APPLY } from "./services";
import type { ResultId, Text } from "./types";

const IDS = Array.from({ length: 12 }, (_, i) => (i + 1) as ResultId);

describe("從已確診進來（from=care、from=confirmed）：不問確診題", () => {
  it("從首頁進來要問確診題，從找人照顧或已確診進來不問", () => {
    expect(askedQuestions({ stage: "none" }, "home")).toContain("dx");
    for (const from of ["care", "confirmed"] as const) {
      expect(dxPrefilled(from)).toBe(true);
      expect(askedQuestions({ stage: "none" }, from)).not.toContain("dx");
    }
    expect(dxPrefilled("home")).toBe(false);
  });

  it("問題順序：目前進度、日常生活、住院、居住地（沒有確診題）", () => {
    expect(askedQuestions({ stage: "none", life: "most", inpatient: "no" }, "care")).toEqual(["stage", "life", "inpatient", "city"]);
  });

  it("確診題代答「已確診」，已確診不問家人條件，結果是第 8 列", () => {
    expect(toFlow({ stage: "none" }, "care").dx).toBe("confirmed");
    expect(resultOf({ stage: "none", life: "most", inpatient: "no", city: "taipei" }, "care")).toBe(8);
    expect(resultOf({ stage: "none", life: "rarely", city: "taipei" }, "confirmed")).toBe(3);
    expect(resultOf({ stage: "none", life: "most", inpatient: "yes", city: "taipei" }, "care")).toBe(6);
  });

  it("flow.ts 的跳題沒有被改：已確診從首頁選「已確診」答案算出的結果和代答相同", () => {
    for (const life of ["most", "some", "rarely", "unsure"] as const)
      for (const inpatient of ["yes", "no"] as const) {
        const a: CheckAnswers = { stage: "none", life, inpatient, city: "taipei" };
        expect(resultOf(a, "care")).toBe(resultOf({ ...a, dx: "confirmed" }, "home"));
      }
  });

  it("回答摘要第一列寫「已確診（在首頁選的）」，而且不能改", () => {
    const items = summaryItems({ stage: "none", life: "some", inpatient: "no" }, "care");
    expect(items[0]).toEqual({ q: "dx", text: DX_FROM_HOME, locked: true });
    expect(DX_FROM_HOME).toBe("已確診（在首頁選的）");
    expect(items.filter((i) => i.locked)).toHaveLength(1);
    expect(items.map((i) => i.q)).toEqual(["dx", "stage", "life", "inpatient"]);
  });

  it("從首頁進來，摘要裡確診題照一般答案，可以改", () => {
    const items = summaryItems({ stage: "none", dx: "suspect", life: "some", inpatient: "no" }, "home");
    expect(items.find((i) => i.q === "dx")).toEqual({ q: "dx", text: "懷疑失智、還沒確診" });
  });

  it("答案裡殘留的確診題答案被清掉，不影響結果", () => {
    const pruned = pruneAnswers({ stage: "none", dx: "none", life: "most", inpatient: "no" }, "care");
    expect(pruned.dx).toBeUndefined();
    expect(resultOf(pruned, "care")).toBe(8);
  });

  it("parseFrom 只認 care、confirmed，其他一律當首頁", () => {
    expect(parseFrom("care")).toBe("care");
    expect(parseFrom("confirmed")).toBe("confirmed");
    expect(parseFrom("x")).toBe("home");
    expect(parseFrom(null)).toBe("home");
  });
});

describe("其他縣市", () => {
  it("居住地題的選項有臺北市、新北市、其他縣市", () => {
    expect(CITY_CHOICES.map((c) => c.label)).toEqual(["臺北市", "新北市", "其他縣市"]);
    expect(QS.city.select).toBe(true);
  });

  it("選其他縣市照樣給結果（不依縣市的判斷不變）", () => {
    expect(resultOf({ stage: "none", dx: "suspect", life: "rarely", city: "other" }, "home")).toBe(4);
    expect(resultOf({ stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "other" }, "home")).toBe(8);
  });

  it("其他縣市不問行政區：即使結果要列單位，居住地題也只問縣市", () => {
    expect(askedQuestions({ stage: "none", dx: "suspect", life: "rarely", city: "other" }, "home", { city: "other" })).not.toContain("city");
  });

  it("每個結果在其他縣市都有標題、主要按鈕和下一步，文字裡沒有臺北或新北專屬的內容", () => {
    for (const id of IDS) {
      const r = getResultOther(id);
      expect(r.title, `R${id}`).toBe(getResult(id, "taipei").title);
      expect(r.cta.label.length).toBeGreaterThan(0);
      expect(r.cta.kind === "tel" || r.cta.kind === "anchor", `R${id} 主要按鈕不能是雙北專屬的網址或單位`).toBe(true);
      expect(r.after.length).toBeGreaterThan(0);
      const texts: Text[] = [r.lead, ...r.how, ...(r.codo ? [r.codo.body, r.codo.title] : [])];
      const all = texts.map(textToPlain).join("｜") + r.after.join("｜") + r.cta.label;
      for (const bad of ["臺北", "新北", "1999", "ltc.health.gov.taipei", "service.ntpc"]) expect(all, `R${id} 含「${bad}」`).not.toContain(bad);
      expect(r.how.every((t) => typeof t === "string" || !t.some((p) => typeof p !== "string" && "link" in p))).toBe(true);
    }
  });

  it("第 8、9 列在其他縣市：主要按鈕改成撥打 1966 申請，下一步不含臺北的 24 小時來電", () => {
    for (const id of [8, 9] as const) {
      const r = getResultOther(id);
      expect(r.cta).toEqual({ kind: "tel", label: "撥打 1966 申請", tel: "1966" });
      expect(r.after.join()).not.toContain("24 小時");
      expect(r.after).toEqual(getResult(id, "taipei").after.slice(1));
    }
  });

  it("第 3、4、10 列在其他縣市：不列單位，主要按鈕撥 1966；第 2 列不寫臺北的 24 小時來電", () => {
    for (const id of [3, 4, 10] as const) expect(getResultOther(id).cta).toEqual({ kind: "tel", label: "撥打 1966", tel: "1966" });
    expect(textToPlain(getResultOther(2).lead)).toBe("評估時，把日常需要幫忙的地方說清楚。");
  });

  it("結果頁上方的說明用 breadboard 的原句", () => {
    expect(OTHER_CITY_NOTE).toBe("附近單位與各縣市申請網址目前只收錄臺北市與新北市");
  });
});

describe("直接申請長照", () => {
  it("臺北市、新北市是各自的線上申請（開新分頁），其他縣市撥 1966", () => {
    expect(applyAction("taipei")).toEqual({ label: "臺北市線上申請 ↗", href: LTC_APPLY, external: true });
    expect(applyAction("newtaipei")).toEqual({ label: "新北市線上申請 ↗", href: NTPC_APPLY, external: true });
    expect(applyAction("other")).toEqual({ label: "撥打 1966 申請", href: "tel:1966", external: false });
    expect(CITY.taipei.ltcApply).toBe(LTC_APPLY);
  });
});

describe("題目的前進、補答與作廢", () => {
  it("nextUnasked：沒答過的題目才會被問；跳過（空字串）算答過", () => {
    expect(nextUnasked({}, "home")).toBe("stage");
    expect(nextUnasked({ stage: "none" }, "home")).toBe("dx");
    expect(nextUnasked({ stage: "none", dx: "" }, "home")).toBe("life");
    expect(nextUnasked({ stage: "none" }, "care")).toBe("life");
  });

  it("改答案後，因跳題不再經過的題目，原本的答案作廢", () => {
    const pruned = pruneAnswers({ stage: "waiting", dx: "suspect", life: "most", inpatient: "no", elder: ["age65"], city: "taipei" }, "home");
    expect(pruned).toEqual({ stage: "waiting", city: "taipei" });
  });

  it("已選過縣市、結果不需要行政區：居住地題不再問；結果需要行政區而且還沒選：再問", () => {
    const needsNoDistrict = { stage: "none", dx: "confirmed", life: "most", inpatient: "no" } as const;
    expect(askedQuestions(needsNoDistrict, "home", { city: "taipei" })).not.toContain("city");
    const needsDistrict = { stage: "none", dx: "suspect", life: "rarely" } as const;
    expect(askedQuestions(needsDistrict, "home", { city: "taipei" })).toContain("city");
    expect(askedQuestions(needsDistrict, "home", { city: "taipei", district: "大安區" })).not.toContain("city");
  });

  it("改答案後結果要列單位、縣市已選但沒有行政區：nextUnasked 回到居住地題補問行政區，不直接出結果", () => {
    const edited = { stage: "none", dx: "suspect", life: "rarely" } as const;
    expect(nextUnasked(edited, "home", { city: "taipei" })).toBe("city");
    expect(nextUnasked(edited, "home", { city: "taipei", district: "大安區" })).toBeUndefined();
    // 其他縣市不問行政區
    expect(nextUnasked(edited, "home", { city: "other" })).toBeUndefined();
  });

  it("withRegion 把已選的地區帶成居住地答案；自己答過的不被蓋掉", () => {
    expect(withRegion({ stage: "none" }, { city: "newtaipei", district: "板橋區" })).toEqual({ stage: "none", city: "newtaipei", district: "板橋區" });
    expect(withRegion({ city: "taipei" }, { city: "newtaipei" })).toEqual({ city: "taipei" });
  });

  it("跳過的題目在摘要裡顯示「未回答」並可補答", () => {
    const items = summaryItems({ stage: "none", dx: "", life: "most", inpatient: "no", elder: [] }, "home");
    expect(items.find((i) => i.q === "dx")).toEqual({ q: "dx", text: "確診狀況：未回答", skipped: true });
    expect(items.find((i) => i.q === "elder")).toEqual({ q: "elder", text: "家人條件：未回答", skipped: true });
  });
});

describe("結果頁網址上的編號", () => {
  it("只收 1～12", () => {
    for (const id of IDS) expect(parseResultId(String(id))).toBe(id);
    for (const bad of ["0", "13", "01", "1.0", "", "abc", "-1", "1e1", " 1"]) expect(parseResultId(bad), bad).toBeNull();
  });
});
