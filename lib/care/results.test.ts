import { describe, expect, it } from "vitest";
import { dxNorm, resolveResult } from "./flow";
import { RESULTS, UNSURE_NOTE, getResult, linkHref, showsUnsureNote, textToPlain } from "./results";
import { applyTextRevisions, loadPrototype, toFamily } from "./prototype-source";
import { nearUnits } from "./units";
import type { Answers, CityCode, ResultId, Text } from "./types";

const CITIES: CityCode[] = ["taipei", "newtaipei"];
const IDS = Array.from({ length: 12 }, (_, i) => (i + 1) as ResultId);
const strip = (s: string) => s.replace(/<[^>]+>/g, "");

interface ProtoModel {
  title: string;
  lead: string;
  cta: { label: string; kind: string; href: string } | null;
  cta2: unknown;
  how: string[];
  applied: string;
  after: string[];
  afterNote: string;
  codo: { title: string; body: string; tel?: { n: string; tel: string }; button?: { act: string; label: string } } | null;
  near: string | null;
  unsureNote: boolean;
}

const proto = loadPrototype();
function model(n: number, city: CityCode, ans: Record<string, unknown>): ProtoModel {
  proto.state.city = city;
  proto.state.ans = ans;
  // 研究者 2026-11-09：全站「長輩」改「家人」，原型還寫「長輩」，比對前把原型的文字也換成「家人」
  // 研究者 2026-11-18 核准的追溯表改版（revisions.ts，第 6 列住院頁三句）：原型的舊句換成新句再比
  return applyTextRevisions(toFamily(JSON.parse(JSON.stringify(proto.run(`resultModel(${n})`))) as ProtoModel));
}

describe("12 個結果頁", () => {
  it("每一頁都有主標題、說明句、主要按鈕、「這算不算申請長照」那一句、怎麼做、下一步（兩個縣市都有）", () => {
    for (const id of IDS)
      for (const c of CITIES) {
        const r = getResult(id, c);
        expect(r.title.length, `R${id} title`).toBeGreaterThan(0);
        expect(textToPlain(r.lead).length, `R${id} lead`).toBeGreaterThan(0);
        expect(r.cta.label.length, `R${id} cta`).toBeGreaterThan(0);
        expect(r.applied.length, `R${id} applied`).toBeGreaterThan(0);
        expect(r.how.length, `R${id} how`).toBeGreaterThan(0);
        expect(r.after.length, `R${id} after`).toBeGreaterThan(0);
      }
  });

  it("RESULTS 剛好 12 列，列號 1～12", () => {
    expect(Object.keys(RESULTS).map(Number)).toEqual(IDS);
  });

  it("共照中心與據點的三列（3、4、10）標了要列附近單位", () => {
    expect(IDS.filter((id) => RESULTS[id].near).join()).toBe("3,4,10");
    expect(RESULTS[3].near).toBe("unit");
    expect(RESULTS[4].near).toBe("cc");
    expect(RESULTS[10].near).toBe("cc");
  });
});

describe("每一頁的文字和原型 resultModel 逐項相同（兩個縣市、三種確診狀況）", () => {
  const scenarios: Array<[string, Answers]> = [
    ["懷疑", { stage: "none", dx: "suspect", life: "most" }],
    ["已確診", { stage: "none", dx: "confirmed", life: "most" }],
    ["沒有懷疑", { stage: "none", dx: "none", life: "most" }],
  ];

  for (const id of IDS)
    for (const c of CITIES)
      for (const [label, ans] of scenarios) {
        it(`第 ${id} 列，${c}，${label}`, () => {
          const m = model(id, c, { ...ans, district: "" });
          const r = getResult(id, c);
          expect(r.title).toBe(m.title);
          expect(textToPlain(r.lead)).toBe(strip(m.lead));
          expect(r.how.map(textToPlain)).toEqual(m.how.map(strip));
          expect(r.applied).toBe(m.applied);
          expect(r.after).toEqual(m.after);
          expect(r.afterNote).toBe(m.afterNote);
          expect(r.near ?? null).toBe(m.near);
          expect(m.cta2).toBeNull();

          // 主要按鈕（這一區沒選行政區，找不到單位時用備援電話）
          expect(m.cta).not.toBeNull();
          const cta = r.cta;
          if (cta.kind === "near") {
            expect(textToPlain(cta.fallbackLabel)).toBe(m.cta!.label);
            expect("tel:" + cta.fallbackTel).toBe(m.cta!.href);
          } else if (cta.kind === "tel") {
            expect(cta.label).toBe(m.cta!.label);
            expect("tel:" + cta.tel).toBe(m.cta!.href);
          } else if (cta.kind === "url") {
            expect(cta.label).toBe(m.cta!.label);
            expect(linkHref(c, cta.to)).toBe(m.cta!.href);
          } else {
            expect(cta.label).toBe(m.cta!.label);
            expect(cta.href).toBe(m.cta!.href);
          }

          // 同時可以做：when 為 dxSuspect 的，只有懷疑或不確定才出現
          const codo = r.codo && (r.codo.when !== "dxSuspect" || dxNorm(ans) === "suspect") ? r.codo : null;
          if (!m.codo) expect(codo).toBeNull();
          else {
            expect(codo).not.toBeNull();
            expect(codo!.title).toBe(m.codo.title);
            expect(textToPlain(codo!.body)).toBe(m.codo.body);
            expect(codo!.tel ?? null).toEqual(m.codo.tel ?? null);
            expect(codo!.button ?? null).toEqual(m.codo.button ?? null);
          }

          // 夾在文字裡的連結：目標網址與連結文字都在原型的 HTML 裡
          r.how.forEach((t: Text, i) => {
            if (typeof t === "string") return;
            for (const p of t)
              if (typeof p !== "string" && "link" in p) {
                expect(m.how[i]).toContain(`href="${linkHref(c, p.link)}"`);
                expect(m.how[i]).toContain(`>${p.label}</a>`);
              }
          });
        });
      }

  it("找得到附近單位時，按鈕寫「打給據點」「打給共照中心」，電話是第一家的撥號", () => {
    const cases: Array<[ResultId, CityCode, string, "unit" | "cc"]> = [
      [3, "taipei", "大安區", "unit"],
      [4, "taipei", "士林區", "cc"],
      [10, "newtaipei", "板橋區", "cc"],
      [4, "newtaipei", "板橋區", "cc"],
    ];
    for (const [id, c, district, type] of cases) {
      const ans = { stage: "none", dx: "suspect", life: "rarely", district };
      const m = model(id, c, ans);
      const cta = getResult(id, c).cta;
      expect(cta.kind).toBe("near");
      const first = nearUnits({ city: c, district, type })[0];
      expect(first, `${c} ${district}`).toBeTruthy();
      expect(cta.label).toBe(m.cta!.label);
      expect("tel:" + first.tel).toBe(m.cta!.href);
    }
  });

  it("新北沒有據點名單：第 3 列即使選了行政區，也改撥備援電話", () => {
    const m = model(3, "newtaipei", { stage: "none", dx: "confirmed", life: "rarely", district: "板橋區" });
    const cta = getResult(3, "newtaipei").cta;
    expect(cta.kind).toBe("near");
    if (cta.kind === "near") expect(textToPlain(cta.fallbackLabel)).toBe(m.cta!.label);
    expect(nearUnits({ city: "newtaipei", district: "板橋區", type: "unit" })).toEqual([]);
  });
});

describe("第 1 題答「不確定」時的提醒", () => {
  it("判定結果是第 3 列以後、第 1 題答不確定或跳過時才出現，和原型一致", () => {
    const stages = ["none", "waiting", "cm", "unsure", ""] as const;
    for (const c of CITIES)
      for (const stage of stages)
        for (const life of ["rarely", "most", "unsure"] as const)
          for (const dx of ["confirmed", "none"] as const) {
            const ans: Answers = { stage, dx, life, inpatient: "no", elder: ["age65"] };
            const n = resolveResult(ans);
            const m = model(n, c, { ...ans });
            expect(showsUnsureNote(ans, c), JSON.stringify([c, ans])).toBe(m.unsureNote);
          }
  });

  it("提醒的文字與連結：可以先查詢申辦進度，連到該縣市的查詢頁", () => {
    expect(textToPlain(UNSURE_NOTE)).toBe("如果可能已經申請過，可以先查詢申辦進度。");
    const html = proto.run<string>("UNSURE_NOTE_HTML()");
    expect(strip(html)).toBe(textToPlain(UNSURE_NOTE));
  });
});

describe("textToPlain", () => {
  it("粗體與連結只留文字", () => {
    expect(textToPlain(["前", { b: "粗" }, "：", { link: "ltcApply", label: "連結" }, "。"])).toBe("前粗：連結。");
    expect(textToPlain("整句")).toBe("整句");
  });
});
