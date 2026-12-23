import { describe, expect, it } from "vitest";
import { dxNorm, lifeNorm, needsDistrict, questionSequence, resolveResult, stageNorm } from "./flow";
import { loadPrototype } from "./prototype-source";
import type { Answers, ElderChoice, QuestionId, ResultId } from "./types";

// 照 docs/prototypes/care-list/checks/check_flow_exhaustive_1108.mjs 與 check_flow_rules_1108.mjs 的做法。
// 下面的 PRED 是照結果表「路徑」欄逐列寫的條件，不呼叫 flow.ts 的任何函式，用來和 resolveResult 對照。

const SKIP = ""; // 單選題跳過；複選題跳過是空陣列
const stageOf = (v: string | undefined) => (v === "cm" ? "cm" : v === "waiting" ? "waiting" : "none");
const dxOf = (v: string | undefined) => (v === "confirmed" ? "confirmed" : v === "none" ? "none" : "suspect");
const lifeOf = (v: string | undefined) => (v === "rarely" ? "rarely" : v === "unsure" || v === SKIP || v === undefined ? "unsure" : "need");
const elderOf = (el: string[]) => {
  const id = ["age65", "indigenous", "cert"].some((x) => el.includes(x));
  return id ? "id" : el.includes("unsure") || !el.includes("none") ? "unsure" : "none";
};

type Raw = { stage: string; dx: string; life: string; inpatient: string; elder: string[] };
const PRED: Record<number, (a: Raw) => boolean> = {
  1: (a) => stageOf(a.stage) === "cm",
  2: (a) => stageOf(a.stage) === "waiting",
  3: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "confirmed",
  4: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "suspect",
  5: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "none",
  6: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) !== "rarely" && a.inpatient === "yes",
  7: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "unsure" && a.inpatient === "no",
  8: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "confirmed",
  9: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed" && elderOf(a.elder) === "id",
  10: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "suspect" && elderOf(a.elder) === "none",
  11: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "none" && elderOf(a.elder) === "none",
  12: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed" && elderOf(a.elder) === "unsure",
};

/** 照規格寫出會出現哪些題目 */
function askedOf(a: { stage: string; dx: string; life: string; inpatient: string }): QuestionId[] {
  const s = stageOf(a.stage);
  if (s === "cm") return ["stage"];
  if (s === "waiting") return ["stage", "city"];
  const q: QuestionId[] = ["stage", "dx", "life"];
  const L = lifeOf(a.life);
  if (L !== "rarely") {
    q.push("inpatient");
    if (L === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed") q.push("elder");
  }
  q.push("city");
  return q;
}

const subsets = <T,>(arr: T[]): T[][] => arr.reduce<T[][]>((acc, x) => acc.concat(acc.map((s) => s.concat(x))), [[]]);
const ELDER_ALL = ["age65", "indigenous", "cert", "none", "unsure"];
/** 畫面上選得到的第 5 題答案：三種身分可複選（含全不選＝跳過），「都不是」「不確定」單獨選 */
const ELDER_UI = subsets(["age65", "indigenous", "cert"]).concat([["none"], ["unsure"]]);
const STAGES = ["none", "waiting", "cm", "unsure", SKIP];
const DXS = ["confirmed", "suspect", "unsure", "none", SKIP];
const LIVES = ["most", "some", "rarely", "unsure", SKIP];

const asAnswers = (o: Record<string, unknown>): Answers => o as Answers;

/** 窮舉：每個答案組合只算一次（沒問到的題目收成 undefined，避免重複計算） */
function buildCombos(): Answers[] {
  const combos = new Map<string, Answers>();
  for (const stage of STAGES)
    for (const dx of DXS)
      for (const life of LIVES)
        for (const inpatient of ["yes", "no"])
          for (const elder of ELDER_UI) {
            const q = askedOf({ stage, dx, life, inpatient });
            const a = asAnswers({
              stage,
              dx: q.includes("dx") ? dx : undefined,
              life: q.includes("life") ? life : undefined,
              inpatient: q.includes("inpatient") ? inpatient : undefined,
              elder: q.includes("elder") ? elder : undefined,
            });
            combos.set(JSON.stringify(a), a);
          }
  return [...combos.values()];
}

const list = buildCombos();
const toRaw = (a: Answers): Raw => ({ stage: a.stage ?? "", dx: a.dx ?? "", life: a.life ?? "", inpatient: a.inpatient ?? "", elder: a.elder ?? [] });

describe("第 1～5 題窮舉：每組答案恰好落到結果表的一列", () => {
  it("每組答案恰好落到 1～12 其中一列，沒有組合落空、沒有落到兩列", () => {
    const bad: unknown[] = [];
    for (const a of list) {
      const matched = Object.keys(PRED).filter((k) => PRED[Number(k)](toRaw(a)));
      const got = resolveResult(a);
      if (matched.length !== 1 || Number(matched[0]) !== got || !Number.isInteger(got) || got < 1 || got > 12) bad.push({ a, matched, got });
    }
    expect(bad).toEqual([]);
    expect(list.length).toBeGreaterThan(300);
  });

  it("12 列每一列都至少有一組答案會走到，各列命中數加總等於組合數", () => {
    const hits: Record<number, number> = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 0]));
    for (const a of list) hits[resolveResult(a)]++;
    for (let n = 1; n <= 12; n++) expect(hits[n], `第 ${n} 列沒有答案走得到`).toBeGreaterThan(0);
    expect(Object.values(hits).reduce((s, v) => s + v, 0)).toBe(list.length);
  });

  it("每題只在規格條件成立時出現（questionSequence 與規格逐組一致）", () => {
    const bad = list.filter((a) => JSON.stringify(questionSequence(a)) !== JSON.stringify(askedOf({ stage: a.stage ?? "", dx: a.dx ?? "", life: a.life ?? "", inpatient: a.inpatient ?? "" })));
    expect(bad).toEqual([]);
  });

  it("第 5 題 32 種複選組合（含畫面選不到的，例如「都不是」加「不確定」）也只落到一列", () => {
    let n = 0;
    for (const elder of subsets(ELDER_ALL))
      for (const dx of DXS)
        for (const life of ["most", "some"]) {
          n++;
          const raw: Raw = { stage: "none", dx, life, inpatient: "no", elder };
          const m = Object.keys(PRED).filter((k) => PRED[Number(k)](raw));
          expect(m.length, JSON.stringify(raw)).toBe(1);
          expect(Number(m[0]), JSON.stringify(raw)).toBe(resolveResult(asAnswers({ ...raw, elder })));
        }
    expect(n).toBe(32 * 5 * 2);
  });

  it("答案是空物件時 resolveResult 仍回傳 1～12", () => {
    const r = resolveResult({});
    expect(Number.isInteger(r) && r >= 1 && r <= 12).toBe(true);
  });

  it("結果與原型 care-entry-v2 的 resolveResult、seqFor、needsDistrict 逐組一致", () => {
    const { run, state } = loadPrototype();
    const resolve = run<(a: unknown) => number>("resolveResult");
    const seq = run<(a: unknown) => string[]>("seqFor");
    const need = run<(a: unknown) => boolean>("needsDistrict");
    void state;
    const extra = ELDER_ALL.map((e) => asAnswers({ stage: "none", dx: "none", life: "most", inpatient: "no", elder: [e] }));
    for (const a of [...list, ...extra, {}, asAnswers({ stage: "bogus" })]) {
      const pa = JSON.parse(JSON.stringify(a)) as Answers;
      expect(resolveResult(a), JSON.stringify(a)).toBe(resolve(pa));
      expect(questionSequence(a), JSON.stringify(a)).toEqual(seq(pa));
      expect(needsDistrict(a), JSON.stringify(a)).toBe(need(pa));
    }
  });
});

describe("跳題規則", () => {
  const q = (o: Record<string, unknown>) => questionSequence(asAnswers(o)).join();
  it("第 1 題一定問", () => {
    expect(questionSequence({})[0]).toBe("stage");
  });
  it("第 1 題答「已有個管師」：只問一題，不問縣市", () => {
    expect(q({ stage: "cm" })).toBe("stage");
  });
  it("第 1 題答「已申請、在等評估」：只再問縣市", () => {
    expect(q({ stage: "waiting" })).toBe("stage,city");
  });
  it("第 1 題答「還沒申請」或「不確定」：才問確診與日常生活", () => {
    for (const s of ["none", "unsure"]) expect(q({ stage: s, dx: "confirmed", life: "rarely" })).toBe("stage,dx,life,city");
  });
  it("第 3 題答「幾乎不用」：不問住院與長輩條件，直接問縣市", () => {
    const seq = questionSequence(asAnswers({ stage: "none", dx: "confirmed", life: "rarely" }));
    expect(seq).not.toContain("inpatient");
    expect(seq).not.toContain("elder");
    expect(seq.at(-1)).toBe("city");
  });
  it("第 3 題答「大部分需要」「有些需要」「不確定」：問住院；答住院就不問長輩條件", () => {
    for (const l of ["most", "some", "unsure"]) expect(q({ stage: "none", dx: "none", life: l, inpatient: "yes" })).toBe("stage,dx,life,inpatient,city");
  });
  it("第 2 題答「已確診」：不問長輩條件；第 3 題答「不確定」、沒住院：不問長輩條件", () => {
    expect(questionSequence(asAnswers({ stage: "none", dx: "confirmed", life: "most", inpatient: "no" }))).not.toContain("elder");
    expect(questionSequence(asAnswers({ stage: "none", dx: "none", life: "unsure", inpatient: "no" }))).not.toContain("elder");
  });
  it("需要幫忙、沒確診、沒住院：順序是確診、日常生活、住院、長輩條件、縣市", () => {
    expect(q({ stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["age65"] })).toBe("stage,dx,life,inpatient,elder,city");
  });
});

describe("行政區：結果是共照中心或據點時才加問", () => {
  it("第 3、4、10 列要問行政區", () => {
    expect(needsDistrict(asAnswers({ stage: "none", dx: "confirmed", life: "rarely" }))).toBe(true);
    expect(needsDistrict(asAnswers({ stage: "none", dx: "suspect", life: "rarely" }))).toBe(true);
    expect(needsDistrict(asAnswers({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["none"] }))).toBe(true);
  });
  it("第 8 列（申請長照）、第 5 列（1966）、已申請在等評估、已有個管師不問行政區", () => {
    expect(needsDistrict(asAnswers({ stage: "none", dx: "confirmed", life: "most", inpatient: "no" }))).toBe(false);
    expect(needsDistrict(asAnswers({ stage: "none", dx: "none", life: "rarely" }))).toBe(false);
    expect(needsDistrict(asAnswers({ stage: "waiting" }))).toBe(false);
    expect(needsDistrict(asAnswers({ stage: "cm" }))).toBe(false);
  });
});

describe("不確定與跳過", () => {
  const row = (o: Record<string, unknown>): ResultId => resolveResult(asAnswers(o));
  it("跳過第 5 題：結果是「資料不足」（第 12 列）；補答 65 歲以上後改成第 9 列", () => {
    expect(row({ stage: "none", dx: "suspect", life: "some", inpatient: "no", elder: [] })).toBe(12);
    expect(row({ stage: "none", dx: "suspect", life: "some", inpatient: "no", elder: ["age65"] })).toBe(9);
  });
  it("跳過第 3 題（日常生活）：照「需要幫忙但不確定」問住院，沒住院直接到第 7 列；補答「大部分需要」，已確診改成第 8 列", () => {
    expect(row({ stage: "none", dx: "confirmed", life: "", inpatient: "no" })).toBe(7);
    expect(row({ stage: "none", dx: "confirmed", life: "most", inpatient: "no" })).toBe(8);
  });
  it("跳過第 2 題（確診）：照「懷疑」處理", () => {
    expect(dxNorm({ dx: "" })).toBe("suspect");
    expect(dxNorm({ dx: "unsure" })).toBe("suspect");
    expect(row({ stage: "none", dx: "", life: "most", inpatient: "no", elder: ["age65"] })).toBe(9);
    expect(row({ stage: "none", dx: "", life: "rarely" })).toBe(4);
  });
  it("第 1 題答「不確定」或跳過：照「還沒申請」走", () => {
    expect(stageNorm({ stage: "unsure" })).toBe("unsure");
    expect(stageNorm({ stage: "" })).toBe("unsure");
    expect(row({ stage: "unsure", dx: "none", life: "rarely" })).toBe(5);
    expect(row({ dx: "none", life: "rarely" })).toBe(5);
  });
  it("第 3 題的跳過與不確定都算不確定", () => {
    expect(lifeNorm({ life: "" })).toBe("unsure");
    expect(lifeNorm({ life: "unsure" })).toBe("unsure");
    expect(lifeNorm({ life: "some" })).toBe("some");
  });
  it("第 5 題答「不確定」到第 12 列、答「都不是」依確診走第 10 或 11 列", () => {
    const base = { stage: "none", life: "most", inpatient: "no" };
    const elders = (e: ElderChoice[], dx: string) => row({ ...base, dx, elder: e });
    expect(elders(["unsure"], "suspect")).toBe(12);
    expect(elders(["none"], "suspect")).toBe(10);
    expect(elders(["none"], "none")).toBe(11);
  });
});
