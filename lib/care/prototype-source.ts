// 只給測試用：讀 docs/prototypes 的原型原始碼，讓測試拿原型當對照。不要從 app、components 匯入。
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { REVISIONS, SOURCE_FIXES, sameCite } from "./revisions";
import type { Cite, CityCode } from "./types";

const ROOT = path.resolve(__dirname, "../..");

/** 讀原型 HTML，行尾統一成 \n。 */
export function readPrototype(name: "care-entry-v2" | "care-list"): string {
  return fs.readFileSync(path.join(ROOT, "docs/prototypes", name, "index.html"), "utf8").replace(/\r\n/g, "\n");
}

/** 這些欄位的值是程式用的代號，不是畫面文字，逐字比對時跳過。 */
const CODE_KEYS = new Set(["kind", "to", "when", "near", "link"]);

/** 把資料裡每一個字串值攤平成 [路徑, 字串]，程式用的代號欄位除外。 */
export function collectStrings(value: unknown, path = "$"): Array<[string, string]> {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => collectStrings(v, `${path}[${i}]`));
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([k, v]) => (CODE_KEYS.has(k) ? [] : collectStrings(v, `${path}.${k}`)));
  return [];
}

/**
 * 逐字比對：長度 minLength 以上的字串，必須整句出現在 source 裡。
 * 例外只有 allowComposed 列出路徑的字串：原型是用 + 把幾段接起來的（例如新北「提出申請」那句接 NTPC_FIRST），
 * 整句不會出現在原始碼裡。allowComposed[路徑] 寫出每一段，要求資料的字串等於各段接起來，而且每一段都逐字出現在 source。
 * missing 是找不到的字串；composed 是靠分段才過的路徑。
 */
export function findNotVerbatim(
  entries: Array<[string, string]>,
  source: string,
  allowComposed: Record<string, readonly string[]> = {},
  minLength = 6,
): { missing: Array<[string, string]>; composed: string[] } {
  const missing: Array<[string, string]> = [];
  const composed: string[] = [];
  for (const [path, s] of entries) {
    if (s.length < minLength || source.includes(s)) continue;
    const pieces = allowComposed[path];
    if (pieces && pieces.join("") === s && pieces.every((p) => p.length > 0 && source.includes(p))) composed.push(path);
    else missing.push([path, s]);
  }
  return { missing, composed };
}

/**
 * 研究者 2026-11-09 決定全站給照顧者看的文字把「長輩」改成「家人」（官方引文不改）。
 * 原型原始碼還寫「長輩」，所以逐字比對時，把原型的文字也做同一個替換再比：資料只能和原型差在「長輩」變「家人」。
 */
export const toFamilyText = (s: string): string => s.replaceAll("長輩", "家人");

/** 深層把物件、陣列裡每個字串的「長輩」換成「家人」。 */
export function toFamily<T>(value: T): T {
  if (typeof value === "string") return toFamilyText(value) as T;
  if (Array.isArray(value)) return value.map((v) => toFamily(v)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toFamily(v)])) as T;
  return value;
}

/**
 * 研究者 2026-11-18 核准的追溯表改版（revisions.ts）讓 SERVICES 和凍結原型有幾處不同。和原型逐欄比對前，
 * 把 SERVICES（JSON 複本）還原成原型：新加的句子拿掉、取代舊句的換回舊句、還原後是空的 whatMore 拿掉。
 * 只動 revisions.ts 寫明的服務、縣市與欄位；其他地方一個字都不動。
 */
export function undoServiceRevisions<T extends Array<Record<string, unknown>>>(services: T): T {
  type Holder = { whatMore?: string[]; more?: string[]; step1?: string };
  const out = JSON.parse(JSON.stringify(services)) as Array<Holder & { id: string; city: Record<string, Holder> }>;
  for (const r of REVISIONS) {
    if (!("svc" in r.at)) continue;
    const at = r.at;
    const s = out.find((x) => x.id === at.svc);
    if (!s) continue;
    const holders: Holder[] = at.cities === "all" ? [s] : at.cities.map((c) => s.city[c]);
    for (const h of holders) {
      const arr = h[at.field];
      if (!arr) continue;
      const k = arr.indexOf(r.text);
      if (k < 0) continue;
      if (r.replaces) arr[k] = r.replaces;
      else arr.splice(k, 1);
      if (at.field === "whatMore" && arr.length === 0) delete h.whatMore;
    }
  }
  // 2026-12-04 官方出處監測的欄位文字修正（revisions.ts 的 SOURCE_FIXES）：現在的字串換回原型的字串
  for (const fx of SOURCE_FIXES) {
    const h = out.find((x) => x.id === fx.svc)?.city[fx.city];
    if (fx.field && h && h[fx.field.name] === fx.field.now) h[fx.field.name] = fx.field.was;
    // 電話按鈕文字（phones[index].n）的修正也換回原型的字串
    const p = fx.phone && (h as { phones?: Array<{ n: string }> } | undefined)?.phones?.[fx.phone.index];
    if (fx.phone && p && p.n === fx.phone.now) p.n = fx.phone.was;
  }
  return out as unknown as T;
}

/**
 * 2026-12-04 官方出處監測的逐欄出處修正（revisions.ts 的 SOURCE_FIXES）讓 CITES 和凍結原型有幾處不同。
 * 和原型逐段比對前，把某縣市的 CITES（JSON 複本）還原成原型：現在官方原文的那幾段（now）換回原型那一段（was）。
 * now 找不到就丟錯，讓還原函式沒做事時測試失敗。
 */
export function undoCiteFixes(cites: Record<string, Cite[]>, city: CityCode): Record<string, Cite[]> {
  const out = JSON.parse(JSON.stringify(cites)) as Record<string, Cite[]>;
  for (const fx of SOURCE_FIXES) {
    if (fx.city !== city) continue;
    for (const { was, now } of fx.cites) {
      const arr = out[fx.svc];
      const i = arr.findIndex((x) => sameCite(x, now[0]));
      if (i < 0) throw new Error(`CITES 裡找不到 SOURCE_FIXES 的新引文：${fx.svc}/${now[0].quote}`);
      arr.splice(i, now.length, was);
    }
  }
  return out;
}

/** 原型的字串遇到被改版取代的舊句（RESULTS、CALC_TEXT 那幾條），換成新句：用在和原型 resultModel 逐項比對。 */
export function applyTextRevisions<T>(value: T): T {
  const swap = new Map(REVISIONS.filter((r) => "path" in r.at && r.replaces).map((r) => [r.replaces as string, r.text]));
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return swap.get(v) ?? v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

export interface PrototypeState {
  city: string;
  ans: Record<string, unknown>;
}

/**
 * 執行 care-entry-v2 的資料與判斷程式（從 "use strict" 到「v2 原型自己的程式」之前），
 * 回傳 run(expr) 在同一個環境裡算一段運算式。state 是原型的全域 state，改它就能換縣市與答案。
 */
export function loadPrototype(): { run: <T = unknown>(expr: string) => T; state: PrototypeState } {
  const html = readPrototype("care-entry-v2");
  const start = html.indexOf('"use strict";');
  const end = html.indexOf("/* ===== 以下是 v2 原型自己的程式 ===== */");
  if (start < 0 || end < 0) throw new Error("找不到原型的資料與判斷區塊");
  const state: PrototypeState = { city: "taipei", ans: {} };
  const ctx = vm.createContext({ state });
  vm.runInContext(html.slice(start, end), ctx);
  return { run: <T = unknown>(expr: string) => vm.runInContext(expr, ctx) as T, state };
}
