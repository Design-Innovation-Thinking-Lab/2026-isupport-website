import { describe, expect, it } from "vitest";
import {
  CHAN_ALSO, CITES, CITY, CITY_ORDER, FORM_BOX, LTC_APPLY, LTC_PROGRESS, NOT_LISTED, NTPC_APPLY, NTPC_PROGRESS, SERVICES,
  channelsOf, formBoxes, getService, listServices,
} from "./services";
import { loadPrototype, toFamily, undoCiteFixes, undoServiceRevisions } from "./prototype-source";
import { SOURCE_FIXES, sameCite } from "./revisions";
import type { Cite, CityCode } from "./types";

const CITIES: CityCode[] = ["taipei", "newtaipei"];
const json = <T,>(v: T): unknown => JSON.parse(JSON.stringify(v));

describe("16 項服務", () => {
  it("共 16 項，編號不重複", () => {
    expect(SERVICES).toHaveLength(16);
    expect(new Set(SERVICES.map((s) => s.id)).size).toBe(16);
  });

  it("getService 找得到全部編號，找不到的編號回傳 undefined", () => {
    for (const s of SERVICES) expect(getService(s.id)).toBe(s);
    expect(getService("not_a_service")).toBeUndefined();
  });

  it("listServices() 回傳全部；給縣市時拿掉原型不放的服務（臺北的到宅醫療、新北的衛星定位器補助）", () => {
    expect(listServices()).toHaveLength(16);
    expect(listServices("taipei").map((s) => s.id)).not.toContain("home_medical");
    expect(listServices("taipei")).toHaveLength(15);
    expect(listServices("newtaipei").map((s) => s.id)).not.toContain("gps");
    expect(listServices("newtaipei")).toHaveLength(15);
    expect(NOT_LISTED).toEqual({ taipei: ["home_medical"], newtaipei: ["gps"] });
  });

  it("每項服務的每個縣市資料，都有 src 或對應的逐欄出處（cite）", () => {
    const missing: string[] = [];
    for (const s of SERVICES)
      for (const c of CITIES) {
        const d = s.city[c];
        const cites = CITES[c][s.id] || [];
        if (!d.src && cites.length === 0) missing.push(`${s.id}/${c}`);
      }
    expect(missing).toEqual([]);
  });

  it("每項服務的每個縣市資料都有 src（官方頁面網址）", () => {
    const missing: string[] = [];
    for (const s of SERVICES) for (const c of CITIES) if (!s.city[c].src) missing.push(`${s.id}/${c}`);
    expect(missing).toEqual([]);
  });

  it("逐欄出處：每一段都有欄位、引文與網址，網址是 http(s) 開頭", () => {
    for (const c of CITIES)
      for (const s of SERVICES)
        for (const cite of CITES[c][s.id]) {
          expect(cite.fields.length).toBeGreaterThan(0);
          expect(cite.quote.length).toBeGreaterThan(0);
          expect(cite.url).toMatch(/^https?:\/\//);
        }
  });

  it("逐欄出處引用的欄位，都是這項服務在該縣市真的有的欄位", () => {
    const bad: string[] = [];
    for (const c of CITIES)
      for (const s of SERVICES) {
        const d = s.city[c] as Record<string, unknown>;
        for (const cite of CITES[c][s.id])
          for (const f of cite.fields) if (!(f in d) && !(f === "what" && s.what)) bad.push(`${s.id}/${c}/${f}`);
      }
    expect(bad).toEqual([]);
  });

  it("官方寫「A、B 或 C」的三擇一保持同一項：手鍊的身分證明是一項，沒有拆開", () => {
    const prep = getService("bracelet")!.city.taipei.prep!;
    expect(prep[0]).toBe("身心障礙證明（手冊）、醫師診斷證明書或失蹤查尋人口登記聯單");
  });

  it("臺北手鍊：現場可領地點 6 處、代收單位、費用、申請書與兩個官方來源都在", () => {
    const b = getService("bracelet")!.city.taipei;
    expect(b.sites).toHaveLength(6);
    expect(b.step1).toContain("失智共同照護中心、各區老人服務中心、社會福利服務中心、社會局身心障礙者福利科或老人福利科代為收件");
    expect(b.fee).toContain("250 元");
    expect(b.form).toMatch(/\.odt$/);
    const urls = new Set(CITES.taipei.bracelet.map((c) => c.url));
    expect(urls.size).toBeGreaterThanOrEqual(2);
  });
});

describe("申請與進度查詢網址", () => {
  it("臺北、新北各有線上申請與查進度網址，CITY 用的是同一份常數", () => {
    expect(CITY.taipei.ltcApply).toBe(LTC_APPLY);
    expect(CITY.taipei.ltcProgress).toBe(LTC_PROGRESS);
    expect(CITY.newtaipei.ltcApply).toBe(NTPC_APPLY);
    expect(CITY.newtaipei.ltcProgress).toBe(NTPC_PROGRESS);
    expect(CITY_ORDER).toEqual(["taipei", "newtaipei"]);
  });
  it("申請長照的服務，url 用的是該縣市的線上申請網址", () => {
    for (const id of ["home_care", "day_care", "respite", "transport"]) {
      expect(getService(id)!.city.taipei.url).toBe(LTC_APPLY);
      expect(getService(id)!.city.newtaipei.url).toBe(NTPC_APPLY);
    }
  });
});

describe("申請表勾選與申請管道", () => {
  it("formBoxes：同一格只列一次（新北的居家、日照、家托是同一格）", () => {
    expect(formBoxes(["home_care", "day_care", "family_care"], "newtaipei")).toEqual(["照顧服務(居家服務/日間照顧/家庭托顧)"]);
    expect(formBoxes(["home_care", "day_care", "family_care"], "taipei")).toEqual(["居家服務", "日間照顧服務", "家庭托顧服務"]);
    expect(formBoxes(["nope"], "taipei")).toEqual([]);
    expect(Object.keys(FORM_BOX)).toEqual(["taipei", "newtaipei"]);
  });
  it("channelsOf：主要管道在前，另外寫到的管道在後；沒有主要管道就是空陣列", () => {
    expect(channelsOf(getService("home_care")!, "newtaipei")).toEqual(["online", "phone", "onsite"]);
    expect(channelsOf(getService("home_care")!, "taipei")).toEqual(["online", "phone"]);
    expect(channelsOf(getService("home_medical")!, "taipei")).toEqual([]);
    expect(CHAN_ALSO.taipei.home_care).toEqual(["phone"]);
  });
});

describe("與原型 care-entry-v2 的資料逐欄一致", () => {
  it("SERVICES（16 項服務、兩個縣市）和原型 SVCS 合併 NEWTAIPEI 後的資料完全相同（不含 cite）", () => {
    const { run } = loadPrototype();
    const proto = json(run("SVCS.map((s) => ({ ...s, city: { taipei: { ...s.city.taipei, cite: undefined }, newtaipei: { ...s.city.newtaipei, cite: undefined } } }))"));
    // 研究者 2026-11-09：全站「長輩」改「家人」；原型還寫「長輩」，所以把原型資料換成「家人」再比
    // 研究者 2026-11-18 核准的追溯表改版（revisions.ts）先還原成原型的樣子再比，其他欄位一個字都不能差
    expect(undoServiceRevisions(json(SERVICES) as Array<Record<string, unknown>>)).toEqual(toFamily(proto));
  });

  it("還原追溯表改版的對照組：沒有還原時，SERVICES 和原型確實不同（還原函式真的有做事）", () => {
    const { run } = loadPrototype();
    const proto = json(run("SVCS.map((s) => ({ ...s, city: { taipei: { ...s.city.taipei, cite: undefined }, newtaipei: { ...s.city.newtaipei, cite: undefined } } }))"));
    expect(json(SERVICES)).not.toEqual(toFamily(proto));
  });

  it("CITES 和原型展開後的 cite 完全相同（每段的欄位、引文、網址）", () => {
    const { run } = loadPrototype();
    for (const c of CITIES) {
      const proto = json(run(`Object.fromEntries(SVCS.map((s) => [s.id, s.city.${c}.cite]))`));
      // 2026-12-04 官方出處監測的修正（revisions.ts 的 SOURCE_FIXES）先還原成原型的樣子再比，其他段一個字都不能差
      expect(undoCiteFixes(json(CITES[c]) as Record<string, Cite[]>, c)).toEqual(proto);
    }
  });

  it("還原出處修正的對照組：沒有還原時，CITES 和原型確實不同；每一段修正都真的在 CITES 裡", () => {
    const { run } = loadPrototype();
    const changed = new Set(SOURCE_FIXES.map((f) => f.city));
    expect(changed.size).toBeGreaterThan(0);
    for (const c of changed) {
      const proto = json(run(`Object.fromEntries(SVCS.map((s) => [s.id, s.city.${c}.cite]))`));
      expect(json(CITES[c])).not.toEqual(proto);
    }
    for (const fx of SOURCE_FIXES)
      for (const { was, now } of fx.cites) {
        expect(CITES[fx.city][fx.svc].some((x) => sameCite(x, was)), `${fx.svc} 還留著原型的舊引文`).toBe(false);
        for (const n of now) expect(CITES[fx.city][fx.svc].some((x) => sameCite(x, n)), `${fx.svc}／${n.quote}`).toBe(true);
      }
  });

  it("新北衛星定位器第一步用官方現在的稱呼「Easy Go 線上申請」，不再寫 App；電話與 LINE 預約的說法不變", () => {
    const step1 = getService("gps")!.city.newtaipei.step1!;
    expect(step1).toBe("電話或 Easy Go 線上申請預約新北市輔具資源中心評估；遠距評估可用 LINE，需事先預約。");
    expect(step1).not.toContain("App");
  });

  it("CITY、FORM_BOX、CHAN_ALSO、NOT_LISTED 與原型相同", () => {
    const { run } = loadPrototype();
    expect(json(CITY)).toEqual(toFamily(json(run("CITY"))));
    expect(json(FORM_BOX)).toEqual(json(run("FORM_BOX")));
    expect(json(CHAN_ALSO)).toEqual(json(run("CHAN_ALSO")));
    expect(json(NOT_LISTED)).toEqual(json(run("NOT_LISTED")));
  });
});
