import { describe, expect, it } from "vitest";
import { cellText, toCsv } from "./csv";
import { formatTaipeiDateTime, parseTaipeiDateTime, taipeiDateKey } from "./time";

describe("csv", () => {
  it("開頭有 BOM、列之間用 CRLF、每格加雙引號", () => {
    const out = toCsv(["研究編號", "備註"], [["F01", '他說"好"']]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out.slice(1)).toBe('"研究編號","備註"\r\n"F01","他說""好"""');
  });

  it("像公式的儲存格前置單引號", () => {
    for (const s of ["=HYPERLINK(1)", "+1", "-1", "@SUM", "\tx", "\rx"]) {
      expect(cellText(s), JSON.stringify(s)).toBe(`'${s}`);
    }
    expect(cellText("F01")).toBe("F01");
  });

  it("時間寫成台北時間", () => {
    expect(cellText(new Date("2026-12-09T16:30:00Z"))).toBe("2026-12-10 00:30");
    expect(cellText(null)).toBe("");
  });
});

describe("time", () => {
  it("taipeiDateKey 與 formatTaipeiDateTime", () => {
    expect(taipeiDateKey(new Date("2026-12-09T15:59:00Z"))).toBe("2026-12-09");
    expect(taipeiDateKey(new Date("2026-12-09T16:00:00Z"))).toBe("2026-12-10");
    expect(formatTaipeiDateTime(new Date("2026-12-01T02:05:00Z"))).toBe("2026-12-01 10:05");
  });

  it("parseTaipeiDateTime：沒時區的輸入當台北時間，壞日期回 null", () => {
    expect(parseTaipeiDateTime("2026-12-12")?.toISOString()).toBe("2026-12-11T16:00:00.000Z");
    expect(parseTaipeiDateTime("2026-12-12T09:30")?.toISOString()).toBe("2026-12-12T01:30:00.000Z");
    expect(parseTaipeiDateTime("2026-12-12T09:30:00Z")?.toISOString()).toBe("2026-12-12T09:30:00.000Z");
    expect(parseTaipeiDateTime("2026-02-31")).toBeNull();
    expect(parseTaipeiDateTime("明天")).toBeNull();
    expect(parseTaipeiDateTime(20261212)).toBeNull();
  });
});
