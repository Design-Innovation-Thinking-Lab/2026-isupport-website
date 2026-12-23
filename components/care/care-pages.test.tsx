/** @vitest-environment jsdom */

import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultId } from "@/lib/care/types";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => "/resources/check",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { default: ApplyLongTerm } = await import("./ApplyLongTerm");
const { default: CheckFlow } = await import("./CheckFlow");
const { default: ResultView } = await import("./ResultView");
const { default: DiagnosisUnits } = await import("./DiagnosisUnits");
const { default: CareServices } = await import("./CareServices");
const { LTC_APPLY, NTPC_APPLY, SERVICES } = await import("@/lib/care/services");
const { default: HospitalGoal } = await import("./HospitalGoal");
const { default: MoneyGoal } = await import("./MoneyGoal");
const { makeGlosser } = await import("./ResultText");
const { default: ResourcesPage } = await import("@/app/(main)/resources/page");
const { getResult, textToPlain } = await import("@/lib/care/results");
const { placedUnits, otherDistrictUnits, cityUnitsByDistrict, NTPC_CC, UNITS_SRC } = await import("@/lib/care/units");
const { default: CentersList, CC_MAP } = await import("./CentersList");
const { default: SourceNote } = await import("./SourceNote");
const { default: ForeignPage } = await import("@/app/(main)/resources/goal/foreign/page");
const { default: DiagnosisPage } = await import("@/app/(main)/resources/goal/diagnosis/page");
const { default: DiagnosisGuide } = await import("./DiagnosisGuide");
const { FOREIGN_GUIDE } = await import("@/lib/care/guide-foreign");
const { DIAGNOSIS_GUIDE } = await import("@/lib/care/guide-diagnosis");
const { RESIDENTIAL_GUIDE } = await import("@/lib/care/guide-residential");
const { itemsFor } = await import("@/lib/care/guides");
const { SUPPORT_SECTIONS } = await import("@/lib/care/guide-support");
const { default: SupportPage } = await import("@/app/(main)/resources/goal/support/page");
const { default: PlanningPage } = await import("@/app/(main)/resources/goal/planning/page");
const { default: CareGoalPage } = await import("@/app/(main)/resources/goal/care/page");
const { default: HospitalPage } = await import("@/app/(main)/resources/goal/hospital/page");
const { default: MoneyPage } = await import("@/app/(main)/resources/goal/money/page");
const { default: WanderingPage } = await import("@/app/(main)/resources/goal/wandering/page");
const { GUIDE_SHORT } = await import("@/lib/care/guide-ui");
const { default: ServiceDirectory } = await import("./ServiceDirectory");
const { default: CityBar } = await import("./CityBar");
const { default: ResourceItem } = await import("./ResourceItem");
const { whatUrls } = await import("@/lib/care/directory");
const { default: ResourceItemPage, generateStaticParams: itemParams } = await import("@/app/(main)/resources/item/[slug]/page");
const { OTHER_CITY_NOTE, getResultOther } = await import("@/lib/care/region");
const { IDENT_NOTE, LTC_RATES } = await import("@/lib/care/rates");
const { CHECK_KEY, REGION_KEY } = await import("@/lib/care/storage");

const IDS = Array.from({ length: 12 }, (_, i) => (i + 1) as ResultId);
const flush = async () => {
  for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};

describe("照護資源畫面", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.sessionStorage.clear();
    nav.push.mockClear();
    nav.replace.mockClear();
    nav.search = "";
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = async (el: React.ReactElement) => {
    await act(async () => root.render(el));
    await flush();
  };
  const pick = async (label: string) => {
    const input = [...container.querySelectorAll<HTMLInputElement>("label")].find((l) => l.textContent === label)?.querySelector("input");
    expect(input, `找不到選項「${label}」`).toBeTruthy();
    await act(async () => input!.click());
  };
  const press = async (label: string) => {
    const b = [...container.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent === label);
    expect(b, `找不到按鈕「${label}」`).toBeTruthy();
    await act(async () => b!.click());
    await flush();
  };
  const legend = () => container.querySelector("legend")?.textContent;
  const choose = async (select: HTMLSelectElement, value: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };

  // 目標頁的縣市在頁首用三顆按鈕切換（按下的那顆 aria-pressed）
  const cityButtons = () => [...container.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="家人住的縣市"] button')];
  const pickCity = async (label: string) => {
    const b = cityButtons().find((x) => x.textContent === label);
    expect(b, `找不到縣市按鈕「${label}」`).toBeTruthy();
    await act(async () => b!.click());
    await flush();
  };
  const pressedCity = () => cityButtons().filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);

  describe("直接申請長照（照護資源頁與找人照顧頁共用）", () => {
    it("選縣市後，按鈕換成該縣市的線上申請；其他縣市顯示撥打 1966", async () => {
      await render(<ApplyLongTerm />);
      const select = () => container.querySelector("select")!;
      const btn = () => container.querySelector<HTMLAnchorElement>("a.care-btn")!;

      expect(btn().textContent).toBe("臺北市線上申請 ↗");
      expect(btn().getAttribute("href")).toBe(LTC_APPLY);
      expect(btn().getAttribute("target")).toBe("_blank");
      expect(btn().getAttribute("rel")).toContain("noopener");

      await choose(select(), "newtaipei");
      expect(btn().textContent).toBe("新北市線上申請 ↗");
      expect(btn().getAttribute("href")).toBe(NTPC_APPLY);

      await choose(select(), "other");
      expect(btn().textContent).toBe("撥打 1966 申請");
      expect(btn().getAttribute("href")).toBe("tel:1966");
      expect(btn().getAttribute("target")).toBeNull();
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
    });

    it("縣市選一次就沿用：存進 sessionStorage，重新整理（重新畫出來）還在", async () => {
      await render(<ApplyLongTerm />);
      await choose(container.querySelector("select")!, "newtaipei");
      expect(JSON.parse(window.sessionStorage.getItem(REGION_KEY)!)).toEqual({ city: "newtaipei" });
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(<ApplyLongTerm />);
      expect(container.querySelector("a.care-btn")!.textContent).toBe("新北市線上申請 ↗");
    });

    it("同一頁兩個地方用地區時會同步：上方改選新北市，申請長照按鈕跟著換", async () => {
      await render(
        <>
          <ApplyLongTerm id="apply-a" />
          <ApplyLongTerm id="apply-b" />
        </>,
      );
      const selects = container.querySelectorAll("select");
      await choose(selects[0], "newtaipei");
      const btns = [...container.querySelectorAll<HTMLAnchorElement>("a.care-btn")].map((a) => a.textContent);
      expect(btns).toEqual(["新北市線上申請 ↗", "新北市線上申請 ↗"]);
    });
  });

  describe("判斷題（一次一題）", () => {
    it("從「找人照顧」進來（from=care）：不問確診題，答完到第 8 列", async () => {
      nav.search = "from=care";
      await render(<CheckFlow />);
      expect(legend()).toBe("目前進行到哪一步？");
      await pick("還沒申請長照");
      await press("下一題");
      expect(legend()).toBe("洗澡、穿衣、上廁所、走路，家人需要別人幫忙嗎？");
      await pick("大部分需要");
      await press("下一題");
      expect(legend()).toBe("家人現在住院中嗎？");
      await pick("否");
      await press("下一題");
      expect(legend()).toBe("住在哪個縣市？");
      await pick("臺北市");
      await press("看建議的下一步");
      expect(nav.push).toHaveBeenCalledWith("/resources/result/8?city=taipei");
      // 整串題目裡沒有出現過確診題
      expect(container.textContent).not.toContain("家人有沒有確診失智？");
    });

    it("第 1 題答「已經有個管師」：直接到第 1 列，沒問過縣市就不在網址帶臺北市", async () => {
      await render(<CheckFlow />);
      await pick("已經有個管師");
      await press("看建議的下一步");
      expect(nav.push).toHaveBeenCalledWith("/resources/result/1");
    });

    it("從首頁進來：問確診題；選「其他縣市」照樣給結果，不問行政區", async () => {
      await render(<CheckFlow />);
      await pick("還沒申請長照");
      await press("下一題");
      expect(legend()).toBe("家人有沒有確診失智？");
      await pick("還沒確診，但懷疑");
      await press("下一題");
      await pick("幾乎不用");
      await press("下一題");
      expect(legend()).toBe("住在哪個縣市？");
      await pick("其他縣市");
      expect(container.querySelector("#q-district")).toBeNull();
      await press("看建議的下一步");
      expect(nav.push).toHaveBeenCalledWith("/resources/result/4?city=other");
    });

    it("選臺北市而結果要列單位（第 4 列）時，居住地題多一個行政區選單，選了才帶進結果", async () => {
      await render(<CheckFlow />);
      await pick("還沒申請長照");
      await press("下一題");
      await pick("還沒確診，但懷疑");
      await press("下一題");
      await pick("幾乎不用");
      await press("下一題");
      await pick("臺北市");
      const district = container.querySelector<HTMLSelectElement>("#q-district")!;
      expect(district).toBeTruthy();
      // 行政區還沒選時不能前進，結果頁才不會一出來沒有單位可以打
      const primary = [...container.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent === "看建議的下一步")!;
      expect(primary.disabled).toBe(true);
      await choose(district, "大安區");
      expect(primary.disabled).toBe(false);
      expect(JSON.parse(window.sessionStorage.getItem(REGION_KEY)!)).toEqual({ city: "taipei", district: "大安區" });
      await press("看建議的下一步");
      expect(nav.push).toHaveBeenCalledWith("/resources/result/4?city=taipei");
    });

    it("答案存在 sessionStorage：重新整理（重新畫出來）接在上次答到的地方", async () => {
      nav.search = "from=care";
      await render(<CheckFlow />);
      await pick("還沒申請長照");
      await press("下一題");
      expect(JSON.parse(window.sessionStorage.getItem(CHECK_KEY)!)).toEqual({ from: "care", answers: { stage: "none" } });
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(<CheckFlow />);
      expect(legend()).toBe("洗澡、穿衣、上廁所、走路，家人需要別人幫忙嗎？");
    });

    it("住院題與居住地題不能跳過，其他題可以跳過", async () => {
      nav.search = "from=care";
      await render(<CheckFlow />);
      expect([...container.querySelectorAll("button")].some((b) => b.textContent === "跳過這題")).toBe(true);
      await pick("還沒申請長照");
      await press("下一題");
      await pick("大部分需要");
      await press("下一題");
      expect(legend()).toBe("家人現在住院中嗎？");
      expect([...container.querySelectorAll("button")].some((b) => b.textContent === "跳過這題")).toBe(false);
    });

    it("每個選項高度至少 48px 的樣式類別，單選題用 fieldset 加 legend", async () => {
      await render(<CheckFlow />);
      expect(container.querySelector("fieldset legend")).toBeTruthy();
      expect(container.querySelectorAll("fieldset.care-radios label").length).toBe(4);
    });
  });

  describe("結果頁：12 個結果都顯示得出標題與主要按鈕", () => {
    const html = (id: ResultId, city: string) => renderToStaticMarkup(<ResultView id={id} cityParam={city} />);

    for (const city of ["taipei", "newtaipei", "other"] as const)
      for (const id of IDS)
        it(`第 ${id} 列，${city}`, () => {
          const out = html(id, city);
          const r = getResult(id, city === "other" ? "taipei" : city);
          expect(out).toContain(`<h1 id="r-title">${r.title}</h1>`);
          expect(out, "主要按鈕").toContain("care-btn block");
          expect(out).toContain(textToPlain(r.applied).replace(/&/g, "&amp;"));
          expect(out).toContain("接下來會發生什麼");
          if (city === "other") {
            expect(out).toContain(OTHER_CITY_NOTE);
            for (const bad of ["ltc.health.gov.taipei", "service.ntpc.gov.tw", "1999"]) expect(out, bad).not.toContain(bad);
            // 第 1、6 列的主要按鈕是捲到「怎麼做」，不依縣市；其他列的主要按鈕在其他縣市都是撥 1966
            expect(out).toContain(id === 1 || id === 6 ? 'class="care-btn block" href="#r-how"' : 'class="care-btn block" href="tel:1966"');
          }
        });

    it("第 8 列：臺北市的主要按鈕連到臺北線上申請，開新分頁", () => {
      const out = html(8, "taipei");
      expect(out).toMatch(new RegExp(`<a class="care-btn block" href="${LTC_APPLY.replace(/[.?]/g, "\\$&")}" target="_blank" rel="noopener noreferrer">前往臺北市線上申請 ↗</a>`));
      expect(out).toContain("不方便上網：");
      expect(out).toContain("撥打 1966 申請 ☎");
    });

    it("沒有選行政區的第 4 列：不列單位，按鈕撥備援電話，並請使用者選行政區", () => {
      const out = html(4, "taipei");
      expect(out).toContain("選擇行政區，就會列出附近的共照中心。");
      expect(out).toContain('href="tel:1999,1875"');
    });

    it("「長輩」不會出現在任何結果頁（改成家人）", () => {
      for (const id of IDS) for (const c of ["taipei", "newtaipei", "other"]) expect(html(id, c)).not.toContain("長輩");
    });
  });

  describe("結果頁：括號白話加在第一次出現的地方", () => {
    it("12 個結果、三種縣市：每個專有名詞的白話緊接在內文第一次出現的位置（不是排在後面的「接下來會發生什麼」）", async () => {
      const { GLOSS } = await import("@/lib/care/glossary");
      const misplaced: string[] = [];
      for (let id = 1; id <= 12; id++) {
        for (const c of ["taipei", "newtaipei", "other"]) {
          await render(<ResultView id={id as ResultId} cityParam={c} />);
          // 白話只加在內文（p、li），標題與按鈕不加；照 DOM 順序就是閱讀順序
          const text = [...container.querySelectorAll("p, li")].map((e) => e.textContent ?? "").join("\n");
          for (const [t, g] of GLOSS) {
            const at = text.indexOf("（" + g + "）");
            if (at < 0) continue;
            if (text.indexOf(t) + t.length !== at) misplaced.push(`第 ${id} 列 ${c}：${t}`);
          }
        }
      }
      expect(misplaced).toEqual([]);
    });
  });

  describe("結果頁：依回答顯示", () => {
    const store = (from: string, answers: object, region?: object) => {
      window.sessionStorage.setItem(CHECK_KEY, JSON.stringify({ from, answers }));
      if (region) window.sessionStorage.setItem(REGION_KEY, JSON.stringify(region));
    };

    it("從找人照顧進來：回答摘要第一列是「已確診（在首頁選的）」且沒有改答案連結，上方的返回連結回找人照顧", async () => {
      store("care", { stage: "none", life: "some", inpatient: "no", city: "taipei" });
      await render(<ResultView id={8} cityParam="taipei" />);
      const items = [...container.querySelectorAll("#r-summary ~ div li, details li")].map((li) => li.textContent);
      expect(items.some((t) => t?.startsWith("已確診（在首頁選的）"))).toBe(true);
      const lockedLi = [...container.querySelectorAll("li")].find((li) => li.textContent?.startsWith("已確診（在首頁選的）"))!;
      expect(lockedLi.querySelector("a")).toBeNull();
      const other = [...container.querySelectorAll("li")].find((li) => li.textContent?.startsWith("日常生活有些需要人幫忙"))!;
      expect(other.querySelector("a")?.getAttribute("href")).toBe("/resources/check?from=care&edit=life");
      const back = container.querySelector<HTMLAnchorElement>("a.care-back")!;
      expect(back.textContent).toBe("← 找人照顧家人");
      expect(back.getAttribute("href")).toBe("/resources/goal/care");
    });

    it("防走失區塊不先問有沒有走失過，點開就列出手鍊與指紋捺印；臺北市有下載申請書與出處", async () => {
      store("home", { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
      await render(<ResultView id={8} cityParam="taipei" />);
      expect(container.querySelector('input[name="wander"]')).toBeNull();
      const w = container.querySelector("#r-wander")!;
      expect(w.querySelector("summary")!.textContent).toContain("預防走失手鍊、指紋捺印");
      expect(w.textContent).toContain("愛的手鍊");
      expect(w.textContent).toContain("指紋捺印");
      expect(w.textContent).not.toContain("衛星定位");
      expect([...w.querySelectorAll("a")].some((a) => a.textContent === "下載申請書 ↗")).toBe(true);
      expect(w.textContent).toContain("資料來源");
    });

    it("防走失區塊：新北市是線上申請手鍊，其他縣市改撥 1966", async () => {
      store("home", { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "newtaipei" });
      await render(<ResultView id={8} cityParam="newtaipei" />);
      const w = container.querySelector("#r-wander")!;
      expect([...w.querySelectorAll("a")].some((a) => a.textContent === "線上申請 ↗")).toBe(true);
      await render(<ResultView id={8} cityParam="other" />);
      const w2 = container.querySelector("#r-wander")!;
      expect(w2.querySelector('a[href="tel:1966"]')).not.toBeNull();
    });

    it("確診答「沒有懷疑」：不放防走失區塊", async () => {
      store("home", { stage: "none", dx: "none", life: "rarely", city: "taipei" });
      await render(<ResultView id={5} cityParam="taipei" />);
      expect(container.querySelector("#r-wander")).toBeNull();
    });

    it("第 3 列、臺北市、選了行政區：用單位卡片列出該區的據點，每家各有撥打，沒有單一主要按鈕", async () => {
      store("home", { stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" }, { city: "taipei", district: "大安區" });
      await render(<ResultView id={3} cityParam="taipei" />);
      const expected = placedUnits({ city: "taipei", district: "大安區", type: "unit" }).slice(0, 3);
      expect(expected.length).toBeGreaterThan(0);
      const cards = [...container.querySelectorAll(".care-unit")];
      expect(cards.map((c) => c.querySelector("h3")!.textContent)).toEqual(expected.map((u) => u.name));
      for (const [i, c] of cards.entries()) expect(c.querySelector("a.main")!.getAttribute("href")).toBe("tel:" + expected[i].tel);
      expect(container.querySelector(".care-result-top a.care-btn.block")).toBeNull();
    });

    it("結果頁更改地區：「你的回答」裡的居住地跟著換，不用重新整理", async () => {
      store("home", { stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" }, { city: "taipei", district: "大安區" });
      await render(<ResultView id={3} cityParam="taipei" />);
      const summaryText = () => container.querySelector("#r-summary")!.textContent;
      expect(summaryText()).toContain("臺北市大安區");
      await pickCity("新北市");
      expect(summaryText()).toContain("新北市");
      expect(summaryText()).not.toContain("臺北市");
    });

    it("第 10 列、新北市、這一區沒有共照中心：寫明「這一區沒有，以下是同縣市的其他幾間」並列同縣市其他區", async () => {
      store("home", { stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["none"], city: "newtaipei", district: "林口區" }, { city: "newtaipei", district: "林口區" });
      await render(<ResultView id={10} cityParam="newtaipei" />);
      expect(container.textContent).toContain("這一區沒有，以下是同縣市的其他幾間");
      const expected = otherDistrictUnits({ city: "newtaipei", district: "林口區", type: "cc" });
      expect([...container.querySelectorAll(".care-unit h3")].map((h) => h.textContent)).toEqual(expected.map((u) => u.name));
    });

    it("其他縣市：不列單位、不放雙北的連結，結果頁上方寫只收錄雙北", async () => {
      store("home", { stage: "none", dx: "suspect", life: "rarely", city: "other" }, { city: "other" });
      await render(<ResultView id={4} cityParam="other" />);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelectorAll(".care-unit")).toHaveLength(0);
      expect(container.querySelector('a[href*="gov.taipei"], a[href*="ntpc.gov.tw"]')).toBeNull();
      expect(container.querySelector(".care-result-top a.care-btn.block")!.getAttribute("href")).toBe("tel:1966");
    });

    it("「同時可以做」的還沒確診卡片：只在懷疑或不確定時出現", async () => {
      store("home", { stage: "none", dx: "suspect", life: "most", inpatient: "yes", city: "taipei" });
      await render(<ResultView id={6} cityParam="taipei" />);
      expect(container.textContent).toContain("還沒確診的話：也可以聯絡失智共照中心");
      await act(async () => root.unmount());
      root = createRoot(container);
      store("home", { stage: "none", dx: "confirmed", life: "most", inpatient: "yes", city: "taipei" });
      await render(<ResultView id={6} cityParam="taipei" />);
      expect(container.textContent).not.toContain("還沒確診的話");
    });
  });

  describe("確認失智頁", () => {
    it("選臺北市與行政區後，列出附近的共照中心：名稱、地址、電話、「時間請來電確認」、撥打、路線，附資料來源", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "taipei", district: "北投區" }));
      await render(<DiagnosisUnits />);
      const expected = placedUnits({ city: "taipei", district: "北投區", type: "cc" }).slice(0, 3);
      const cards = [...container.querySelectorAll(".care-unit")];
      expect(cards).toHaveLength(expected.length);
      for (const [i, c] of cards.entries()) {
        expect(c.querySelector("h3")!.textContent).toBe(expected[i].name);
        expect(c.textContent).toContain(expected[i].addr!);
        expect(c.textContent).toContain(expected[i].phone);
        expect(c.textContent).toContain("時間請來電確認");
        expect(c.querySelector("a.main")!.getAttribute("href")).toBe("tel:" + expected[i].tel);
        const route = [...c.querySelectorAll("a")].find((a) => a.textContent === "路線 ↗")!;
        expect(route.getAttribute("target")).toBe("_blank");
      }
      expect(container.querySelector(".care-src")!.textContent).toContain("臺北市失智症服務網通訊錄");
    });

    it("這一區沒有時，寫明並列同縣市的其他幾間", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei", district: "林口區" }));
      await render(<DiagnosisUnits />);
      expect(container.textContent).toContain("這一區沒有，以下是同縣市的其他幾間");
      expect(container.querySelectorAll(".care-unit")).toHaveLength(3);
    });

    it("其他縣市：寫明只收錄雙北，改撥 1966", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<DiagnosisUnits />);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
      expect(container.querySelectorAll(".care-unit")).toHaveLength(0);
    });

    it("附近的共照中心下方有一條連到共照中心名單頁的連結", async () => {
      await render(<DiagnosisUnits />);
      expect(container.querySelector('a[href="/resources/centers"]')).toBeTruthy();
    });
  });

  describe("共照中心名單頁：選縣市就依行政區列出全部共照中心", () => {
    it("臺北市（預設）：不用選行政區，列出全部共照中心，數量等於各區加總，附名單出處與全台地圖", async () => {
      await render(<CentersList />);
      const groups = cityUnitsByDistrict("taipei", "cc");
      const total = groups.reduce((n, g) => n + g.units.length, 0);
      expect(total).toBeGreaterThan(10);
      expect(container.querySelectorAll(".care-unit")).toHaveLength(total);
      expect([...container.querySelectorAll(".care-district-h")].map((h) => h.textContent)).toEqual(groups.map((g) => g.district));
      expect(container.querySelector("#c-list-h")?.textContent).toContain(`（${total} 間）`);
      expect(container.querySelector(`a[href="${UNITS_SRC.taipei.url}"]`)).toBeTruthy();
      expect(container.querySelector("iframe")?.getAttribute("src")).toBe(CC_MAP.embed);
      // 沒有行政區選單：點開就列，不先問
      expect(container.querySelector("#centers-district")).toBeNull();
    });

    it("新北市：列出 14 家共照中心", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      await render(<CentersList />);
      expect(container.querySelectorAll(".care-unit")).toHaveLength(NTPC_CC.length);
      expect(NTPC_CC.length).toBe(14);
    });

    it("其他縣市：不列名單，寫明只收錄雙北、改撥 1966，地圖照樣顯示", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<CentersList />);
      expect(container.querySelectorAll(".care-unit")).toHaveLength(0);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
      expect(container.querySelector("iframe")).toBeTruthy();
    });
  });

  describe("找人照顧頁", () => {
    it("三類各一個展開區，列出 SERVICES 對應的服務名稱，臺北市的服務有怎麼申請與出處連結", async () => {
      await render(<CareServices />);
      const groups = [...container.querySelectorAll("details")].map((d) => d.querySelector("summary")!.textContent);
      expect(groups).toEqual(["請人到家裡照顧", "白天送到照顧單位", "住進照顧機構"]);
      const home = SERVICES.find((s) => s.id === "home_care")!;
      const text = container.textContent!;
      expect(text).toContain(home.name);
      expect(text).toContain(home.city.taipei.step1!);
      const src = container.querySelector(`a[href="${home.city.taipei.src}"]`);
      expect(src?.getAttribute("target")).toBe("_blank");
      expect(src?.textContent).toContain("↗");
      expect([...container.querySelectorAll("a")].some((a) => a.getAttribute("href") === "/resources/check?from=care" && a.textContent === "回答幾題，看能不能申請長照")).toBe(true);
    });

    it("其他縣市：不放雙北的怎麼申請，改撥 1966", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<CareGoalPage />);
      const home = SERVICES.find((s) => s.id === "home_care")!;
      expect(container.textContent).not.toContain(home.city.taipei.step1!);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
    });
  });

  describe("外籍看護說明頁：點開就有內容，不先問任何問題", () => {
    const guideIds = () => [...container.querySelectorAll("[data-guide]")].map((e) => e.getAttribute("data-guide"));
    const labelOf = (city: string) => ({ taipei: "臺北市", newtaipei: "新北市", other: "其他縣市" })[city];

    for (const city of ["taipei", "newtaipei", "other"] as const)
      it(`家人住${labelOf(city)}：打開外籍看護頁就列出該縣市看得到的說明卡，整頁沒有任何單選題`, async () => {
        window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city }));
        await render(<ForeignPage />);
        const expected = FOREIGN_GUIDE.flatMap((s) => itemsFor(s, city)).map((i) => i.id);
        expect(expected.length).toBeGreaterThan(8);
        expect(guideIds()).toEqual(expected);
        // 沒有用來決定要不要顯示內容的題目
        expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(0);
        expect(container.querySelector("fieldset")).toBeNull();
        expect(container.querySelector("h1")!.textContent).toBe("聘僱外籍看護");
        expect(container.textContent).not.toContain("長輩");
        // 每張卡都附資料來源連結，電話是撥打按鈕
        for (const card of container.querySelectorAll("[data-guide]")) expect(card.querySelector(".care-cite a"), card.getAttribute("data-guide")!).toBeTruthy();
        // 「直接申請長照」放在最下方
        const apply = container.querySelector("#apply")!;
        const sections = [...container.querySelectorAll("[data-section]")];
        expect(sections.length).toBe(FOREIGN_GUIDE.filter((s) => itemsFor(s, city).length > 0).length);
        for (const s of sections) expect(s.compareDocumentPosition(apply) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      });

    it("臺北市看得到臺北的送件窗口、新北市看得到新北的窗口，其他縣市兩邊都沒有、只有全國的做法", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "taipei" }));
      await render(<ForeignPage />);
      expect(guideIds()).toContain("how-tp");
      expect(guideIds()).not.toContain("how-ntpc");
      expect(container.querySelector('[data-guide="how-tp"] a[href="tel:1999,1865"]')).toBeTruthy();
      await pickCity("新北市");
      expect(guideIds()).toContain("how-ntpc");
      expect(guideIds()).not.toContain("how-tp");
      expect(container.querySelector('[data-guide="how-ntpc"] a[href^="tel:0277163667"]')).toBeTruthy();
      await pickCity("其他縣市");
      expect(guideIds()).not.toContain("how-tp");
      expect(guideIds()).not.toContain("how-ntpc");
      expect(guideIds()).toContain("how-order");
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
    });

    it("失智家人的資格照勞動部的分類寫：CDR 2 分以上是重症案件、CDR 一分是一般案件", async () => {
      await render(<ForeignPage />);
      const card = container.querySelector('[data-guide="who-dementia"]')!.textContent!;
      expect(card).toContain("2 分以上，歸為「重症案件」");
      expect(card).toContain("CDR 一分，或失智症輕度的身心障礙證明，歸為「一般案件」");
    });
  });

  describe("找人照顧頁：外籍看護與住進照顧機構", () => {
    it("「聘僱外籍看護」下面有一條連到外籍看護說明頁的連結，別的服務沒有", async () => {
      await render(<CareServices />);
      const links = [...container.querySelectorAll<HTMLAnchorElement>('a[href="/resources/goal/foreign"]')];
      expect(links).toHaveLength(1);
      expect(links[0].textContent).toBe("外籍看護怎麼申請、要等多久 →");
      expect(links[0].closest("article")!.querySelector("h3")!.textContent).toContain("聘僱外籍看護");
    });

    it("其他縣市也看得到外籍看護說明頁的連結（頁面內容不依縣市）", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<CareServices />);
      expect(container.querySelector('a[href="/resources/goal/foreign"]')).toBeTruthy();
    });

    it("「住進照顧機構」展開區：住宿式機構服務下面接著機構種類、費用、補助、查名單與空床的卡", async () => {
      await render(<CareServices />);
      const stay = container.querySelector("#care-stay")!;
      expect(stay.querySelector("summary")!.textContent).toBe("住進照顧機構");
      const expected = RESIDENTIAL_GUIDE.flatMap((s) => itemsFor(s, "taipei")).map((i) => i.id);
      expect([...stay.querySelectorAll("[data-guide]")].map((e) => e.getAttribute("data-guide"))).toEqual(expected);
      expect(expected).toContain("res-tp-types");
      expect(stay.querySelector('[data-guide="res-tp-types"]')!.textContent).toContain("養護型");
      // 排在原本的服務項目之後
      const service = [...stay.querySelectorAll("article:not([data-guide])")].find((a) => a.querySelector("h3")?.textContent?.includes("住宿式機構入住與補助"))!;
      expect(service).toBeTruthy();
      expect(service.compareDocumentPosition(stay.querySelector('[data-guide="res-tp-types"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // 展開區裡沒有區塊標題與面板，只有卡片
      expect(stay.querySelector("[data-section]")).toBeNull();
    });

    it("住宿式機構的費用只寫「收費上限」或「收費基準」，臺北市那份帶出 100 年訂定", async () => {
      await render(<CareServices />);
      const fee = container.querySelector('[data-guide="res-fee-tp"]')!.textContent!;
      expect(fee).toContain("收費基準，100 年 4 月 12 日訂定");
      expect(fee).toContain("每月收費上限");
      expect(fee).not.toContain("實際收費");
    });

    it("臺北市的空床只寫「每月更新一次，詳細可用床位請洽該機構」，不寫「即時」；新北市沒有空床卡", async () => {
      await render(<CareGoalPage />);
      const bed = container.querySelector('[data-guide="res-bed-tp"]')!.textContent!;
      expect(bed).toContain("每月更新一次，詳細可用床位請洽該機構");
      expect(bed).not.toContain("即時");
      await pickCity("新北市");
      expect(container.querySelector('[data-guide="res-bed-tp"]')).toBeNull();
      expect(container.querySelector('[data-guide="res-ntpc-types"]')).toBeTruthy();
    });

    it("其他縣市：機構展開區只剩全國通用的卡，沒有雙北的卡與雙北連結", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<CareServices />);
      const ids = [...container.querySelectorAll("#care-stay [data-guide]")].map((e) => e.getAttribute("data-guide"));
      expect(ids).toEqual(RESIDENTIAL_GUIDE.flatMap((s) => itemsFor(s, "other")).map((i) => i.id));
      expect(ids.length).toBeGreaterThan(0);
      expect(container.querySelector('#care-stay a[href*="gov.taipei"], #care-stay a[href*="ntpc.gov.tw"]')).toBeNull();
    });
  });

  describe("確認失智頁：「掛哪一科」說明卡", () => {
    const guideIds = () => [...container.querySelectorAll("[data-guide]")].map((e) => e.getAttribute("data-guide"));

    it("臺北市（預設）：看得到掛哪一科、家人不肯看醫生、關懷專線；出處名稱是「臺北市政府」", async () => {
      await render(<DiagnosisGuide />);
      expect(guideIds()).toEqual(DIAGNOSIS_GUIDE.flatMap((s) => itemsFor(s, "taipei")).map((i) => i.id));
      expect(guideIds()).toEqual(expect.arrayContaining(["dx-dept", "dx-refuse", "dx-line"]));
      const dept = container.querySelector('[data-guide="dx-dept"]')!;
      // 官方 115-12-17 改寫答案：網站照新寫法，舊的「目前只有…」與「記憶門診等字樣」不再出現
      expect(dept.textContent).toContain("神經內科和精神科可以診斷失智症。");
      expect(dept.textContent).toContain("可找家附近有提供失智症診斷的大型醫院，看神經內科、精神科或記憶門診。");
      expect(dept.textContent).not.toContain("目前只有精神科和神經內科");
      expect(dept.textContent).not.toContain("記憶門診等字樣");
      // 追溯表第 3 項加了臺北市立聯合醫院的初診報到規定，出處多兩頁；第一個仍是臺北市政府
      expect([...dept.querySelectorAll(".care-cite a")].map((a) => a.textContent)).toEqual([
        "臺北市政府｜常見問答：懷疑家人失智，要看哪一科 ↗",
        "臺北市立聯合醫院｜健康諮詢：初診可否預約掛號 ↗",
        "臺北市立聯合醫院｜掛號須知 ↗",
      ]);
      expect(container.querySelector('[data-guide="dx-line"] a[href="tel:0800474580"]')).toBeTruthy();
    });

    it("臺北市：家人不肯看醫生的卡跟著官方 115-12-17 的更新，和平婦幼撥 2311、陽明撥 6376，刪掉的分機與「市場、公園」那句不再出現", async () => {
      await render(<DiagnosisGuide />);
      const refuse = container.querySelector('[data-guide="dx-refuse"]')!.textContent!;
      expect(refuse).not.toContain("市場");
      const phones = container.querySelector('[data-guide="dx-refuse-phones"]')!;
      const hrefs = [...phones.querySelectorAll("a[href^='tel:']")].map((a) => a.getAttribute("href"));
      expect(hrefs).toEqual(expect.arrayContaining(["tel:0223889595,2311", "tel:0228353456,6376"]));
      expect(phones.textContent).toContain("和平婦幼院區 (02)2388-9595 轉 2311");
      expect(phones.textContent).toContain("陽明院區 (02)2835-3456 轉 6376");
      for (const gone of ["2313", "6265"]) {
        expect(phones.textContent).not.toContain(gone);
        expect(hrefs.join(" ")).not.toContain(gone);
      }
    });

    it("新北市：看不到臺北限定的卡（掛哪一科、家人不肯看醫生），全國的卡與新北市的卡照樣顯示", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      await render(<DiagnosisGuide />);
      const ids = guideIds();
      for (const tp of ["dx-dept", "dx-tp-cc", "dx-refuse", "dx-refuse-phones"]) expect(ids, tp).not.toContain(tp);
      expect(ids).toEqual(expect.arrayContaining(["dx-quick", "dx-cc", "dx-line", "dx-ntpc"]));
      expect(container.textContent).not.toContain("臺北市立聯合醫院");
      expect(container.textContent).not.toContain("gov.taipei");
    });

    it("其他縣市：只看得到全國的卡（簡易辨識問卷、共照中心、關懷專線）", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<DiagnosisGuide />);
      expect(guideIds()).toEqual(["dx-quick", "dx-cc", "dx-line"]);
    });

    it("確認失智頁：說明卡在「附近的失智共照中心」上方，在頁面上換縣市後說明卡跟著換", async () => {
      await render(<DiagnosisPage />);
      const firstCard = container.querySelector("[data-guide]")!;
      const units = container.querySelector("#g-units")!;
      expect(firstCard.compareDocumentPosition(units) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(guideIds()).toContain("dx-dept");
      await pickCity("新北市");
      expect(guideIds()).not.toContain("dx-dept");
      expect(guideIds()).toContain("dx-ntpc");
      expect(container.textContent).not.toContain("長輩");
    });
  });

  describe("照顧資源頁的入口連結", () => {
    it("六個入口都連到自己的目標頁，沒有一個連到全部照顧資源（新版版面的細節見 app/(main)/resources/page.test.tsx）", async () => {
      await render(<ResourcesPage />);
      const linkOf = (title: string) => [...container.querySelectorAll<HTMLAnchorElement>("a.tw-rlink")].find((a) => a.querySelector("b")?.textContent === title);
      expect(linkOf("家人正在住院")?.getAttribute("href")).toBe("/resources/goal/hospital");
      expect(linkOf("錢與補助")?.getAttribute("href")).toBe("/resources/goal/money");
      expect(linkOf("照顧者的心理支持")?.getAttribute("href")).toBe("/resources/goal/support");
      expect(linkOf("預先安排")?.getAttribute("href")).toBe("/resources/goal/planning");
      const goals = ["找人照顧家人", "家人正在住院", "錢與補助", "預防走失", "照顧者的心理支持", "預先安排"];
      expect(goals.map((t) => linkOf(t)?.getAttribute("href")).filter((h) => !h || h === "/resources/all")).toEqual([]);
    });
  });

  describe("照顧者的心理支持頁、預先安排頁：選縣市就直接列說明卡", () => {
    const cards = () => [...container.querySelectorAll("[data-guide]")].map((e) => e.getAttribute("data-guide"));

    it("心理支持頁（臺北市）：一打開就有關懷專線、1925、臺北的心理諮商與家照據點，撥打按鈕用 tel:，沒有任何單選題", async () => {
      await render(<SupportPage />);
      expect(cards()).toEqual(expect.arrayContaining(["caregiver-line", "line-1925", "tp-counsel", "jz-taipei"]));
      expect(cards()).not.toContain("jz-newtaipei");
      expect(container.querySelector('a[href="tel:0800507272"]')).toBeTruthy();
      expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(0);
      // 臺北家照據點：一區一列，區域名稱在列上
      expect(container.querySelector('[data-guide="jz-taipei"] .care-phones')?.textContent).toContain("文山區");
      expect(container.querySelector('a[href="/resources/goal/care"]')).toBeTruthy();
    });

    it("心理支持頁：新北市換成新北的衛生所諮商與家照據點；其他縣市只留全國的卡", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      await render(<SupportPage />);
      expect(cards()).toEqual(expect.arrayContaining(["nt-banqiao", "jz-newtaipei"]));
      expect(cards()).not.toContain("tp-counsel");
      await act(async () => root.unmount());
      root = createRoot(container);
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<SupportPage />);
      const national = SUPPORT_SECTIONS.flatMap((s) => itemsFor(s, "other")).map((i) => i.id);
      expect(cards()).toEqual(national);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
    });

    it("還沒讀到這次瀏覽選的地區時（伺服器端第一次畫面），只列全國通用的卡，不先顯示臺北市限定的卡", () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      const pages = [renderToStaticMarkup(<SupportPage />), renderToStaticMarkup(<PlanningPage />), renderToStaticMarkup(<DiagnosisGuide />), renderToStaticMarkup(<CentersList />)];
      const all = pages.join("");
      expect(all).toContain('data-guide="caregiver-line"');
      for (const id of ["tp-counsel", "jz-taipei", "acp-taipei"]) expect(all).not.toContain(`data-guide="${id}"`);
      expect(pages[3]).not.toContain("care-unit");
      expect(all).not.toContain("目前地區：臺北市");
    });

    it("預先安排頁：預立醫療、安寧意願書、監護與輔助宣告、意定監護、安養信託都直接顯示；健保給付只用衛福部的說法", async () => {
      await render(<PlanningPage />);
      expect(cards()).toEqual(expect.arrayContaining(["acp-what", "acp-nhi", "acp-taipei", "hospice-card", "guardianship", "assistance", "intended-guardian", "trust"]));
      expect(container.textContent).not.toContain("健保不給付");
      expect(container.textContent).not.toContain("長輩");
      expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(0);
    });
  });

  describe("說明卡 B 版：每區一張推薦卡直接展開，其他卡收進「其他選擇」（研究者 2026-11-15）", () => {
    const recOf = (sid: string) => container.querySelector(`[data-section="${sid}"] [data-rec]`)?.getAttribute("data-guide");

    it("心理支持頁（臺北市）：第一區關懷專線與 1925 一起直接展開，其他區一張推薦卡，都不在收合區裡；其他卡都在「其他選擇」裡", async () => {
      await render(<SupportPage />);
      const sections = [...container.querySelectorAll("[data-section]")];
      expect(sections.length).toBe(3);
      for (const s of sections) {
        const recs = s.querySelectorAll("[data-rec]");
        // 追溯表第 24 項：第一區兩張同時展開
        expect(recs, s.getAttribute("data-section")!).toHaveLength(s.getAttribute("data-section") === "call" ? 2 : 1);
        for (const r of recs) expect(r.closest("details")).toBeNull();
        for (const card of s.querySelectorAll("[data-guide]:not([data-rec])")) expect(card.closest("details.care-others"), card.getAttribute("data-guide")!).toBeTruthy();
      }
      expect([...container.querySelectorAll('[data-section="call"] [data-rec]')].map((e) => e.getAttribute("data-guide"))).toEqual(["caregiver-line", "line-1925"]);
      expect(recOf("call")).toBe("caregiver-line");
      expect(recOf("counsel")).toBe("tp-counsel");
      expect(recOf("group")).toBe("jz-taipei");
      // 推薦卡的說明句直接看得到（不在任何收合區裡）
      const rec = container.querySelector('[data-guide="tp-counsel"]')!;
      const firstLine = SUPPORT_SECTIONS.find((s) => s.id === "counsel")!.items.find((i) => i.id === "tp-counsel")!.lines[0].text;
      const li = [...rec.querySelectorAll("li")].find((e) => e.textContent === firstLine)!;
      expect(li).toBeTruthy();
      expect(li.closest("details")).toBeNull();
      expect(rec.querySelector(".care-rec-tag")?.textContent).toBe("推薦");
      // 「其他選擇」的標題列出收在裡面的卡名；1925 已直接展開，不在裡面
      expect(container.querySelector('[data-more="call"] > summary')!.textContent).toContain("失智症關懷專線");
      expect(container.querySelector('[data-more="call"] > summary')!.textContent).not.toContain("安心專線 1925");
      // 1925 卡直接看得到「24 小時、全年無休、免付費」與撥打按鈕
      const n1925 = container.querySelector('[data-guide="line-1925"]')!;
      expect(n1925.textContent).toContain("有心理壓力或情緒困擾時可以打，24 小時、全年無休、免付費。");
      expect(n1925.querySelector('a[href="tel:1925"]')!.textContent).toContain("撥打 1925");
    });

    it("收在「其他選擇」裡的卡只顯示一句話和撥打按鈕，完整說明收在「看細節」", async () => {
      await render(<SupportPage />);
      const card = container.querySelector('[data-guide="dementia-line"]')!;
      const item = SUPPORT_SECTIONS.flatMap((s) => s.items).find((i) => i.id === "dementia-line")!;
      const visible = [...card.children].filter((e) => e.tagName === "P").map((e) => e.textContent);
      expect(visible).toEqual([(GUIDE_SHORT["dementia-line"] ?? item.lines[0]).text]);
      expect(card.querySelector('a[href="tel:0800474580"]')!.closest("details.care-fold")).toBeNull();
      const detail = card.querySelector('details[data-fold="detail"]')!;
      expect(detail.querySelector(".care-cite a")).toBeTruthy();
    });

    it("新北市「找心理師面對面談」推薦社區心理衛生中心，15-45 歲方案收進其他選擇；只有一張卡的區塊不標「推薦」、沒有「其他選擇」", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      await render(<SupportPage />);
      // 追溯表第 27 項
      expect(recOf("counsel")).toBe("nt-center");
      expect(container.querySelector('[data-guide="youth"]')!.closest('[data-more="counsel"]')).toBeTruthy();
      expect(container.querySelector('[data-guide="youth"]')!.textContent).toContain(GUIDE_SHORT.youth.text);
      expect(recOf("group")).toBe("jz-newtaipei");
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(<PlanningPage />);
      const intended = container.querySelector('[data-section="intended"]')!;
      expect(intended.querySelector("[data-rec]")).toBeTruthy();
      expect(intended.querySelector(".care-rec-tag")).toBeNull();
      expect(intended.querySelector("details.care-others")).toBeNull();
    });

    it("伺服器端第一次畫面（還沒讀到地區）：推薦卡也只從全國通用的卡挑", () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "taipei" }));
      const html = renderToStaticMarkup(<SupportPage />);
      expect(html).toMatch(/data-guide="youth" data-rec=""/);
      expect(html).not.toContain('data-guide="tp-counsel"');
    });

    it("外籍看護頁也套用：每區第一張是推薦卡，其他卡在「其他選擇」裡", async () => {
      await render(<ForeignPage />);
      for (const s of FOREIGN_GUIDE) {
        const items = itemsFor(s, "taipei");
        if (items.length === 0) continue;
        expect(recOf(s.id), s.id).toBe(items[0].id);
        if (items.length > 1) expect(container.querySelector(`[data-more="${s.id}"]`), s.id).toBeTruthy();
      }
    });

    it("資料來源的連結文字是「機關｜頁面標題」，不是只有網站名稱", async () => {
      await render(<SupportPage />);
      const links = [...container.querySelectorAll('[data-guide="caregiver-line"] .care-cite a')].map((a) => a.textContent);
      expect(links).toEqual(["衛福部長照專區｜長照平安五守則 ↗", "衛福部｜家庭照顧者關懷專線 ↗", "衛福部長照專區｜全國家照據點分布 ↗", "衛福部｜諮詢服務專線一覽 ↗"]);
      expect(container.querySelector(".care-cite")!.textContent).not.toMatch(/衛生福利部 2/);
    });

    it("每個出處清單（說明卡的「資料來源（N）」、錢與補助試算的出處、單位名單的出處）都用同一個 .care-source 樣式，樣式表把它定成 14px", async () => {
      await render(<SupportPage />);
      const summary = container.querySelector('details[data-fold="cite"] > summary')!;
      expect(summary.textContent).toMatch(/^資料來源（\d+）$/);
      expect(summary.classList.contains("care-source-sum")).toBe(true);
      const inFold = container.querySelectorAll('details[data-fold="cite"] .care-cite');
      expect(inFold.length).toBeGreaterThan(0);
      for (const c of inFold) expect(c.classList.contains("care-source"), c.textContent!).toBe(true);
      // 摘要列已寫「資料來源（N）」，展開後不再重複「資料來源：」（研究者 11/18：同頁不重複）
      for (const c of inFold) expect(c.textContent, c.textContent!).not.toMatch(/資料來源/);

      await render(<MoneyPage />);
      const calc = container.querySelector(".care-calc-src")!;
      expect(calc.textContent).toContain("資料來源：長期照顧服務申請及給付辦法");
      expect(calc.classList.contains("care-source")).toBe(true);

      const note = renderToStaticMarkup(<SourceNote source={UNITS_SRC.taipei} />);
      expect(note).toMatch(/class="care-src care-source"/);

      const css = fs.readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8").replace(/\r\n/g, "\n");
      const rule = (sel: string) => css.match(new RegExp("\\n" + sel.replace(/[.\[\]]/g, "\\$&") + " \\{([^}]*)\\}"))?.[1] ?? "";
      expect(rule(".care-source")).toMatch(/font-size: \.875rem/);
      expect(rule(".care-source")).toMatch(/color: var\(--ui-mu\)/);
      expect(Number(rule(".care-source a").match(/min-height: (\d+)px/)?.[1])).toBeGreaterThanOrEqual(24);
      // 目標頁底下的舊規則不能再把出處清單放大回 1rem 或 44px 高
      expect(css).not.toMatch(/\.tw-goal \.care-cite[^{]*\{[^}]*font-size/);
      expect(css).not.toMatch(/\.tw-goal \.care-cite a[^{]*\{[^}]*min-height: 44px/);
    });
  });

  describe("全部照顧資源：16 項服務用分類、申請方式篩選（研究者 2026-11-15 照建議）", () => {
    const listed = () => [...container.querySelectorAll("[data-service]")].map((e) => e.getAttribute("data-service"));
    const btn = (group: string, label: string) =>
      [...container.querySelectorAll<HTMLButtonElement>(`[aria-label="${group}"] button`)].find((b) => b.textContent === label)!;
    const press = async (b: HTMLButtonElement) => {
      await act(async () => b.click());
    };

    it("臺北市：列出 15 項（到宅醫療臺北不放），每項連到自己的單項資源頁", async () => {
      await render(<ServiceDirectory />);
      expect(listed()).toHaveLength(15);
      expect(listed()).not.toContain("home_medical");
      expect(container.querySelector('[data-service="home_care"]')!.getAttribute("href")).toBe("/resources/item/home-care");
      expect(container.querySelector("[data-count]")!.textContent).toBe("共 15 項");
      // 每項下面一句說明（線框 DIRECTORY），不是分類名稱
      const home = SERVICES.find((s) => s.id === "home_care")!;
      expect(container.querySelector('[data-service="home_care"] small')!.textContent).toBe(home.city.taipei.what || home.what);
      expect(container.querySelector('[data-service="home_care"] small')!.textContent).not.toBe(home.topic);
    });

    it("選分類再選申請方式：白天有人照顧＋線上申請，臺北剩居家服務、日間照顧；換成新北多了家庭托顧", async () => {
      await render(<><CityBar note={false} /><ServiceDirectory /></>);
      await press(btn("依分類篩選", "白天有人照顧"));
      await press(btn("依申請方式篩選", "線上申請"));
      expect(listed()).toEqual(["home_care", "day_care"]);
      expect(btn("依申請方式篩選", "線上申請").getAttribute("aria-pressed")).toBe("true");
      await pickCity("新北市");
      expect(listed()).toEqual(["home_care", "day_care", "family_care"]);
    });

    it("沒有符合的服務時說明沒有，按「清除篩選」回到完整清單", async () => {
      await render(<ServiceDirectory />);
      await press(btn("依分類篩選", "預防走失"));
      await press(btn("依申請方式篩選", "打電話"));
      expect(listed()).toEqual([]);
      const empty = container.querySelector("[data-empty]")!;
      expect(empty.textContent).toContain("沒有符合這些條件的服務");
      await press([...empty.querySelectorAll("button")].find((b) => b.textContent === "清除篩選")!);
      expect(listed()).toHaveLength(15);
    });

    it("其他縣市：不顯示申請方式，列全部 16 項並說明只收錄雙北", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<ServiceDirectory />);
      expect(container.querySelector('[aria-label="依申請方式篩選"]')).toBeNull();
      expect(listed()).toHaveLength(16);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
    });
  });

  describe("單項資源頁：每個欄位都附官方出處", () => {
    const svc = (id: string) => SERVICES.find((s) => s.id === id)!;

    it("臺北市居家服務：怎麼申請等欄位各有出處連結，上方有官方辦理頁與撥打按鈕", async () => {
      await render(<ResourceItem service={svc("home_care")} />);
      const fields = [...container.querySelectorAll("[data-field]")];
      expect(fields.map((f) => f.getAttribute("data-field"))).toEqual(expect.arrayContaining(["what", "step1"]));
      for (const f of fields) expect(f.querySelector(".care-cite a"), f.getAttribute("data-field")!).toBeTruthy();
      const act0 = container.querySelector("#act")!;
      expect(act0.querySelector(`a[href="${LTC_APPLY}"]`)!.textContent).toBe("官方辦理頁 ↗");
      expect(act0.querySelector('a[href^="tel:"]')).toBeTruthy();
      expect(act0.querySelector(".care-cite a")).toBeTruthy();
    });

    it("新北市沒有收錄衛星定位：說明沒有資料並給 1966，不列申請細節", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      await render(<ResourceItem service={svc("gps")} />);
      expect(container.textContent).toContain("新北市目前沒有收錄這項服務的資料");
      expect(container.querySelector('[data-field="step1"]')).toBeNull();
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
    });

    it("其他縣市：只放全國的一句說明（附雙北頁面上同一句的出處），改撥 1966", async () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "other" }));
      await render(<ResourceItem service={svc("day_care")} />);
      expect(whatUrls(svc("day_care"), "other").length).toBeGreaterThan(0);
      const what = container.querySelector('[data-field="what"]')!;
      expect(what.textContent).toContain(svc("day_care").what);
      expect(what.querySelector(".care-cite a")).toBeTruthy();
      expect(container.querySelector('[data-field="step1"]')).toBeNull();
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
    });

    it("其他縣市與雙北：16 項的說明句不是附了出處，就是不顯示（Codex review 2026-11-15）", async () => {
      for (const city of ["taipei", "newtaipei", "other"] as const) {
        window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city }));
        for (const s of SERVICES) {
          await act(async () => root.unmount());
          root = createRoot(container);
          await render(<ResourceItem service={s} />);
          const what = container.querySelector('[data-field="what"]');
          if (what?.querySelector("p:not(.care-note)")) expect(what.querySelector(".care-cite a"), `${city}/${s.id}`).toBeTruthy();
        }
      }
    });

    it("只有失智症確診這項有「附近的單位」，連到共照中心名單", async () => {
      await render(<ResourceItem service={svc("dementia_dx")} />);
      expect(container.querySelector('[data-nearby] a[href="/resources/centers"]')).toBeTruthy();
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(<ResourceItem service={svc("home_care")} />);
      expect(container.querySelector("[data-nearby]")).toBeNull();
    });

    it("伺服器端第一次畫面（還沒讀到地區）：不先顯示任何縣市的申請細節", () => {
      window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "newtaipei" }));
      const html = renderToStaticMarkup(<ResourceItem service={svc("home_care")} />);
      expect(html).not.toContain('data-field="step1"');
      expect(html).not.toContain(LTC_APPLY);
      expect(html).not.toContain("目前地區：");
    });

    it("16 項各有一頁；網址打錯的代號回 404", async () => {
      expect(itemParams()).toHaveLength(16);
      await expect(ResourceItemPage({ params: Promise.resolve({ slug: "no-such-item" }) })).rejects.toThrow();
      const ok = await ResourceItemPage({ params: Promise.resolve({ slug: "bracelet" }) });
      expect(renderToStaticMarkup(ok)).toContain("預防走失：愛的手鍊");
    });
  });

  describe("六個目標頁的最下方都連到全部照顧資源（研究者 2026-11-15 選做法二）", () => {
    it("外籍看護、找人照顧、住院、錢與補助、防走失、心理支持、預先安排：都有「看全部照顧資源」，排在「已經確定要申請長照？」色帶上方", () => {
      const pages = { foreign: ForeignPage, care: CareGoalPage, hospital: HospitalPage, money: MoneyPage, wandering: WanderingPage, support: SupportPage, planning: PlanningPage };
      for (const [name, Page] of Object.entries(pages)) {
        const html = renderToStaticMarkup(<Page />);
        const at = html.indexOf("data-all-resources");
        expect(at, name).toBeGreaterThan(0);
        expect(html.slice(at), name).toContain('href="/resources/all"');
        const apply = html.indexOf("已經確定要申請長照？");
        if (apply >= 0) expect(apply, name).toBeGreaterThan(at);
      }
      // 心理支持頁、預先安排頁沒有申請長照色帶
      for (const Page of [SupportPage, PlanningPage]) expect(renderToStaticMarkup(<Page />)).not.toContain("已經確定要申請長照？");
    });
  });

  describe("括號白話處理器", () => {
    it("同一句話處理兩次結果相同（開發模式子元件會畫兩次，不能第二次就少了括號）", () => {
      const g = makeGlosser();
      const s = "醫院可在出院前協助完成評估，也會判斷是否屬 PAC 收案對象。";
      const first = g(s);
      expect(first).toContain("PAC（");
      expect(g(s)).toBe(first);
      // 別句話裡同一個名詞照舊不再加
      expect(g("PAC 另一句")).toBe("PAC 另一句");
    });
  });

  describe("家人正在住院頁：選了縣市就直接列出出院準備小組的做法", () => {
    /** 畫面上會看到的文字：說明句、怎麼做、接下來會發生什麼，依閱讀順序加括號白話（與頁面同一套規則） */
    const lines = (r: ReturnType<typeof getResult>) => {
      const g = makeGlosser();
      return { lead: g(textToPlain(r.lead)), how: r.how.map((h) => g(textToPlain(h))), after: r.after.map((a) => g(a)) };
    };

    it("臺北市：一打開就有標題、說明句、主要按鈕、怎麼做、接下來會發生什麼，沒有任何要先選的題目", async () => {
      await render(<HospitalGoal />);
      const r = getResult(6, "taipei");
      const l = lines(r);
      const t = container.textContent!;
      expect(container.querySelector("h2#h-title")!.textContent).toBe("先請醫院的出院準備小組協助申請長照");
      expect(t).toContain(l.lead);
      const btn = container.querySelector<HTMLAnchorElement>("a.care-btn.block")!;
      // 追溯表第 11 項：按鈕和標題用同一個詞「出院準備小組」
      expect(btn.textContent).toBe("向出院準備小組詢問");
      expect(btn.getAttribute("href")).toBe("#r-how");
      // 主要按鈕指向的「怎麼做」就在同一頁
      expect(container.querySelector("#r-how")!.textContent).toContain("怎麼做");
      for (const h of l.how) expect(container.querySelector("#r-how")!.textContent).toContain(h);
      expect([...container.querySelectorAll("#r-how li")].map((li) => li.textContent).some((x) => x?.includes("可以這樣開口"))).toBe(true);
      for (const a of l.after) expect(t).toContain(a);
      expect(t).toContain("接下來會發生什麼");
      expect(t).toContain(textToPlain(r.applied));
      // 直接顯示：沒有展開區、沒有單選題
      expect(container.querySelector("details")).toBeNull();
      expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(0);
      expect(t).not.toContain("長輩");
    });

    it("縣市切換後，內容照該縣市的結果表第 6 列：新北市同樣直接顯示，其他縣市寫明只收錄雙北且不放雙北連結", async () => {
      await render(<HospitalPage />);
      expect(pressedCity()).toEqual(["臺北市"]);

      await pickCity("新北市");
      expect(pressedCity()).toEqual(["新北市"]);
      const nt = lines(getResult(6, "newtaipei"));
      expect(container.textContent).toContain(nt.lead);
      for (const a of nt.after) expect(container.textContent).toContain(a);
      expect(container.textContent).not.toContain(OTHER_CITY_NOTE);

      await pickCity("其他縣市");
      expect(pressedCity()).toEqual(["其他縣市"]);
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      const ot = lines(getResultOther(6));
      expect(container.textContent).toContain(ot.lead);
      for (const h of ot.how) expect(container.textContent).toContain(h);
      for (const a of ot.after) expect(container.textContent).toContain(a);
      for (const bad of ["ltc.health.gov.taipei", "service.ntpc.gov.tw", "1999"]) expect(container.innerHTML, bad).not.toContain(bad);
      expect(container.textContent).not.toContain("長輩");
    });

    it("不放「還沒確診的話」那張卡：住院頁沒有可依的回答，也不引導去懷疑失智的路", async () => {
      await render(<HospitalGoal />);
      expect(container.textContent).not.toContain("還沒確診的話");
      expect(container.querySelector('a[href^="tel:1999"]')).toBeNull();
    });
  });

  describe("錢與補助頁：直接顯示試算與其他補助", () => {
    const level = () => container.querySelector<HTMLSelectElement>("#calc-level")!;
    const lis = (sel: string) => [...container.querySelectorAll(sel + " li")].map((li) => li.textContent);
    const HOME_GENERAL = ["基本身體清潔：260 元，自付 41 元", "餐食照顧：310 元，自付 49 元", "協助沐浴及洗頭：325 元，自付 52 元", "陪同就醫：685 元，自付 109 元"];

    it("臺北市：一打開就有試算（不用先按展開），三個條件與其他補助一項一張（四項服務，再接二手輔具、住宿式機構補助、住院臨時看護補助）", async () => {
      await render(<MoneyGoal />);
      const h2 = [...container.querySelectorAll("h2")].map((h) => h.textContent);
      expect(h2).toEqual(["長照補助試算", "其他補助"]);
      // 試算本身不在展開區裡
      expect(container.querySelector("details")).toBeNull();
      expect(container.querySelector("#calc-level")).toBeTruthy();
      expect(container.querySelector("fieldset legend")!.textContent).toBe("經濟身分");
      expect(container.querySelector("#calc-foreign")).toBeTruthy();
      // 一打開就有結果（預設是「還沒評估」，顯示各等級的範圍）
      expect(container.querySelector("#calc-range")).toBeTruthy();
      // 其他補助：四項服務各一張，後面接追溯表 11/18 加的三張（第 15、14、18 項）
      const all = [...container.querySelectorAll("[data-aid]")];
      expect(all.map((c) => c.getAttribute("data-aid"))).toEqual([
        "special_allowance", "disability_cert", "aids_ltc", "aids_disability", "loan-aids", "residential-subsidy", "hospital-care-subsidy",
      ]);
      const cards = all.slice(0, 4);
      for (const c of all.slice(4)) expect(c.querySelector("details")).toBeNull();
      // 住宿式機構補助連到找人照顧頁「住進照顧機構」那一類
      expect(container.querySelector('[data-aid="residential-subsidy"] a[href="/resources/goal/care#care-stay"]')!.textContent).toContain("看住進照顧機構的補助");
      for (const c of cards) {
        const s = SERVICES.find((x) => x.id === c.getAttribute("data-aid"))!;
        expect(c.querySelector("h3")!.textContent).toContain(s.name);
        expect(c.textContent).toContain(s.city.taipei.step1!);
        expect(c.querySelector("details")).toBeNull();
      }
      expect(container.textContent).not.toContain("長輩");
    });

    it("沒有任何單選題是用來決定要不要顯示內容的：整頁只有「經濟身分」這一組單選，而且在試算裡", async () => {
      await render(<MoneyGoal />);
      const radios = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
      expect(radios.map((r) => r.name)).toEqual(["calc-ident", "calc-ident", "calc-ident", "calc-ident"]);
      for (const r of radios) expect(r.closest("section")!.getAttribute("aria-labelledby")).toBe("m-calc-h");
      expect(container.querySelector("input[type=radio]:checked + span")!.textContent).toBe("不知道");
    });

    it("還沒評估（預設）：列出各等級的範圍，附「先確認長照能不能申請」連到判斷題；選了等級就換成該等級的數字", async () => {
      await render(<MoneyGoal />);
      expect(container.querySelector("#calc-range p")!.textContent).toBe("還沒評估：下面是各等級的範圍。要先申請長照，由照管專員到家評估，才知道家人的長照需要等級。");
      expect(lis("#calc-range")).toEqual([
        "每月額度（照顧及專業服務）：10,020～36,180 元",
        "日間照顧全日一天，自付：108～205 元",
        "家庭托顧全日一天，自付：100～166 元",
      ]);
      const link = [...container.querySelectorAll<HTMLAnchorElement>("#calc-range a")].find((a) => a.textContent === "先確認長照能不能申請")!;
      expect(link.getAttribute("href")).toBe("/resources/check?from=confirmed");
      await choose(level(), "3");
      expect(container.querySelector("#calc-range")).toBeNull();
      expect(container.querySelector("#calc-level-result")).toBeTruthy();
    });

    it("3 級、一般戶：每月額度 15,460 元，日照全日 840 元自付 134 元，家托 760 元自付 121 元，居家每次自付 41／49／52／109 元", async () => {
      await render(<MoneyGoal />);
      await choose(level(), "3");
      await pick("以上都不是（一般戶，第三類）");
      expect(container.querySelector("#calc-level-result strong")!.textContent).toBe("長照需要等級第 3 級");
      expect(lis("#calc-level-result")).toEqual([
        "每月額度（照顧及專業服務）：15,460 元",
        "日間照顧全日一天：840 元，自付 134 元",
        "家庭托顧全日一天：760 元，自付 121 元",
      ]);
      expect(lis("#calc-home")).toEqual(HOME_GENERAL);
      expect(container.textContent).toContain("以「一般戶（第三類）」計算，自付比例 16%。");
    });

    it("不知道身分就用一般戶：數字與選一般戶相同，說明寫「以「一般戶」計算」", async () => {
      await render(<MoneyGoal />);
      await choose(level(), "3");
      expect(lis("#calc-level-result")[1]).toBe("日間照顧全日一天：840 元，自付 134 元");
      expect(lis("#calc-home")).toEqual(HOME_GENERAL);
      expect(container.textContent).toContain("以「一般戶」計算，自付比例 16%。");
    });

    it("2 級、第二類（領津貼）：日照全日 675 元自付 33 元；第一類自付都是 0 元", async () => {
      await render(<MoneyGoal />);
      await choose(level(), "2");
      await pick("家人領中低收入老人生活津貼或身心障礙者生活補助（第二類）");
      expect(lis("#calc-level-result")).toContain("日間照顧全日一天：675 元，自付 33 元");
      expect(container.textContent).toContain("自付比例 5%。");
      await pick("家裡是低收入戶或中低收入戶（第一類，自付 0）");
      expect(lis("#calc-level-result")).toContain("日間照顧全日一天：675 元，自付 0 元");
      expect(lis("#calc-home")).toEqual(["基本身體清潔：260 元，自付 0 元", "餐食照顧：310 元，自付 0 元", "協助沐浴及洗頭：325 元，自付 0 元", "陪同就醫：685 元，自付 0 元"]);
    });

    it("家裡有外籍看護：每月額度是一般的 30%（5 級 7,230 元、8 級 10,854 元），各等級範圍的額度也跟著變", async () => {
      await render(<MoneyGoal />);
      await pick("家裡有聘外籍看護（額度是一般的 30%）");
      expect(lis("#calc-range")[0]).toBe("每月額度（照顧及專業服務）：3,006～10,854 元");
      await choose(level(), "5");
      expect(lis("#calc-level-result")[0]).toBe("每月額度（照顧及專業服務）：7,230 元");
      await choose(level(), "8");
      expect(lis("#calc-level-result")[0]).toBe("每月額度（照顧及專業服務）：10,854 元");
      // 價格與自付不受外籍看護影響
      expect(lis("#calc-level-result")[1]).toBe("日間照顧全日一天：1,285 元，自付 205 元");
    });

    it("試算下方附身分說明與試算出處", async () => {
      await render(<MoneyGoal />);
      const result = container.querySelector(".care-calc-result")!;
      const note = [...container.querySelectorAll("p")].find((p) => p.textContent?.includes(IDENT_NOTE))!;
      // 出處放法規附表的官方連結；LTC_RATES.source 是開發者筆記，不上畫面
      const src = container.querySelector(".care-calc-src")!;
      expect(container.textContent).not.toContain(LTC_RATES.source);
      const hrefs = [...src.querySelectorAll("a")].map((a) => a.getAttribute("href"));
      expect(hrefs).toHaveLength(3);
      for (const h of hrefs) expect(h).toMatch(/^https:\/\/law\.moj\.gov\.tw\//);
      for (const el of [note, src]) expect(result.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(container.textContent).toContain("長照需要等級分成第 1 級到第 8 級");
    });

    it("縣市切換：新北市的其他補助換成新北的申請方式；其他縣市寫明只收錄雙北、改撥 1966，且不放寫著臺北做法的特別照顧津貼", async () => {
      await render(<MoneyPage />);
      const nt = (id: string) => SERVICES.find((s) => s.id === id)!.city.newtaipei.step1!;
      await pickCity("新北市");
      expect(pressedCity()).toEqual(["新北市"]);
      expect(container.querySelector('[data-aid="special_allowance"]')!.textContent).toContain(nt("special_allowance"));
      expect(container.querySelector('[data-aid="aids_ltc"]')!.textContent).toContain(nt("aids_ltc"));

      await pickCity("其他縣市");
      expect(container.textContent).toContain(OTHER_CITY_NOTE);
      expect(container.querySelector('a[href="tel:1966"]')).toBeTruthy();
      expect(container.querySelector('[data-aid="special_allowance"]')).toBeNull();
      // 其他縣市：住宿式機構補助全國通用，照樣顯示；臺北限定的二手輔具、住院臨時看護補助不放
      expect([...container.querySelectorAll("[data-aid]")].map((c) => c.getAttribute("data-aid"))).toEqual(["disability_cert", "aids_ltc", "aids_disability", "residential-subsidy"]);
      expect(container.textContent).not.toContain(SERVICES.find((s) => s.id === "aids_disability")!.city.taipei.step1!);
      // 試算和縣市無關，其他縣市照樣可以算
      expect(container.querySelector("#calc-range")).toBeTruthy();
      expect(container.textContent).not.toContain("長輩");
    });
  });
});
