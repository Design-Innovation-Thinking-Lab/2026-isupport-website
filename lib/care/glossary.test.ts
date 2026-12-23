import { describe, expect, it } from "vitest";
import { GLOSS, glossText } from "./glossary";
import { loadPrototype } from "./prototype-source";
import { RESULTS, textToPlain } from "./results";
import type { Text } from "./types";

describe("括號白話", () => {
  it("六個專有名詞各有一句白話", () => {
    expect(GLOSS.map(([t]) => t)).toEqual(["照管專員", "個管師", "共照中心", "據點", "出院準備小組", "PAC"]);
    for (const [, g] of GLOSS) expect(g.length).toBeGreaterThan(5);
  });

  it("第一次出現時加括號，第二次以後不加", () => {
    expect(glossText("照管專員來電，照管專員到府")).toBe("照管專員（政府長照中心派來評估的人）來電，照管專員到府");
  });

  it("原本就接著括號的不再加；詞後面接半形空格時拿掉空格", () => {
    expect(glossText("個管師（社區整合型服務中心）")).toBe("個管師（社區整合型服務中心）");
    expect(glossText("PAC 收案對象")).toBe("PAC（出院後短期的加強復健照護）收案對象");
  });

  it("結果頁每一段文字加括號白話的結果，和原型的 glossText 相同", () => {
    const { run } = loadPrototype();
    const proto = run<(s: string) => string>("glossText");
    const texts: string[] = [];
    const add = (t: Text | undefined) => t && texts.push(textToPlain(t));
    for (const r of Object.values(RESULTS)) {
      add(r.lead);
      r.how?.forEach(add);
      r.after?.forEach(add);
      for (const c of Object.values(r.city ?? {})) {
        add(c?.lead);
        c?.how?.forEach(add);
        c?.after?.forEach(add);
      }
    }
    expect(texts.length).toBeGreaterThan(40);
    for (const t of [...texts, texts.join("\n")]) expect(glossText(t)).toBe(proto(t));
  });
});
