import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NT_GPS_STEP1, SOURCE_FIXES } from "./revisions";
import { CITES, SERVICES } from "./services";
import { sourceTitle } from "./source-titles";
import type { Cite } from "./types";

// 官方出處監測 2026-12-04 的修正（revisions.ts 的 SOURCE_FIXES）：
// services.ts 的逐欄出處（CITES）沒有別的測試核對官方頁快照（核對腳本在凍結原型旁，不在 npm test 裡），
// 所以這裡核對修正過的幾段：
// (1) 新引文逐字出現在該網址的官方頁快照裡（NFKC、忽略空白）；
// (2) 這兩項服務每個有內容的欄位，仍然至少有一段引文支持；
// (3) 畫面上的電話號碼（含分機）都出現在支持 phones 欄位的引文裡；
// (4) 官方網址有登記頁面標題。

const SRC_DIR = path.resolve(__dirname, "../../docs/prototypes/care-list/checks/fixtures/sources");
const strip = (s: string) => s.normalize("NFKC").replace(/\s+/g, "");
const normUrl = (u: string) => u.trim().replace(/\/$/, "");

const snaps = new Map<string, string>();
for (const f of fs.readdirSync(SRC_DIR).filter((x) => x.endsWith(".txt"))) {
  const raw = fs.readFileSync(path.join(SRC_DIR, f), "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^URL: (.+)$/m);
  const cut = raw.indexOf("\n---\n");
  if (m && cut >= 0) snaps.set(normUrl(m[1]), strip(raw.slice(cut + 5)));
}

/** 這段引文是不是逐字出現在它的網址的快照裡；沒有快照也算沒找到。 */
const inSnapshot = (c: Cite): boolean => !!snaps.get(normUrl(c.url))?.includes(strip(c.quote));

/** 一項服務某縣市畫面上有內容的欄位（照 CITES 用的欄位名稱）。 */
function filledFields(svcId: string, city: "taipei" | "newtaipei"): string[] {
  const svc = SERVICES.find((s) => s.id === svcId)!;
  const d = svc.city[city] as unknown as Record<string, unknown>;
  return ["what", "first", "step1", "phones", "who", "later"].filter((f) => {
    const v = f === "what" ? (d.what ?? svc.what) : d[f];
    return Array.isArray(v) ? v.length > 0 : !!v;
  });
}

describe("官方出處監測 2026-12-04 的修正", () => {
  it("修正過的每一段新引文，逐字出現在官方頁快照裡", () => {
    const missing: string[] = [];
    for (const fx of SOURCE_FIXES)
      for (const { now } of fx.cites)
        for (const n of now) if (!inSnapshot(n)) missing.push(`${fx.svc}／${n.url}／${n.quote}`);
    expect(missing).toEqual([]);
  });

  it("對照組：改錯一個字的引文、沒有快照的網址，都會被判成找不到", () => {
    const sample = SOURCE_FIXES[1].cites[0].now[0];
    expect(inSnapshot(sample)).toBe(true);
    expect(inSnapshot({ ...sample, quote: sample.quote.replace("遠距", "近距") })).toBe(false);
    expect(inSnapshot({ ...sample, url: "https://atrc.aihsin.ntpc.gov.tw/Service/999" })).toBe(false);
  });

  it("兩項服務每個有內容的欄位，都還有引文支持", () => {
    const uncovered: string[] = [];
    for (const fx of SOURCE_FIXES) {
      const covered = new Set(CITES[fx.city][fx.svc].flatMap((c) => c.fields));
      for (const f of filledFields(fx.svc, fx.city)) if (!covered.has(f)) uncovered.push(`${fx.svc}／${f}`);
    }
    expect(uncovered).toEqual([]);
  });

  it("畫面上的電話號碼與分機，都出現在支持 phones 欄位的引文裡", () => {
    const bad: string[] = [];
    for (const fx of SOURCE_FIXES) {
      const quotes = strip(CITES[fx.city][fx.svc].filter((c) => c.fields.includes("phones")).map((c) => c.quote).join(" "));
      const digits = quotes.replace(/\D/g, "");
      const phones = (SERVICES.find((s) => s.id === fx.svc)!.city[fx.city].phones ?? []) as Array<{ n: string }>;
      for (const p of phones) {
        const [num, ext] = p.n.split("轉").map((x) => x.replace(/\D/g, ""));
        if (!digits.includes(num)) bad.push(`${fx.svc}／${p.n}：號碼不在引文裡`);
        if (ext && !digits.includes(ext)) bad.push(`${fx.svc}／${p.n}：分機不在引文裡`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("衛星定位器第一步寫官方的新稱呼，而且引文裡真的有這個稱呼；舊稱呼 App 不再出現在畫面欄位", () => {
    const gps = SOURCE_FIXES.find((f) => f.svc === "gps")!;
    expect(gps.field?.now).toBe(NT_GPS_STEP1);
    expect(NT_GPS_STEP1).toContain("Easy Go 線上申請");
    expect(CITES.newtaipei.gps.some((c) => c.fields.includes("step1") && strip(c.quote).includes(strip("Easy Go 線上申請")))).toBe(true);
    const svc = SERVICES.find((s) => s.id === "gps")!;
    expect(JSON.stringify(svc.city.newtaipei)).not.toContain("App");
  });

  it("臺北住宿式補助的電話與洽辦單位，引文網址是補助頁的洽辦資訊分頁，不再用申請說明頁", () => {
    const contact = CITES.taipei.residential.filter((c) => c.fields.includes("phones") || c.fields.includes("who"));
    expect(contact.length).toBe(2);
    expect(contact.map((c) => c.url)).toEqual(Array(2).fill("https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44&s=A1C88B7C5D2C8916"));
    expect(CITES.taipei.residential.some((c) => c.url === "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44")).toBe(false);
  });

  it("新北身心障礙證明：電話按鈕與引文寫官方現在的第三個分機 3794，撥號用的第一個分機 3620 不變，舊的 3644 不再出現", () => {
    const nt = SERVICES.find((s) => s.id === "disability_cert")!.city.newtaipei;
    expect(nt.phones?.[0].n).toBe("(02)2960-3456 分機 3620、3792、3794");
    expect(nt.phones?.[0].tel).toBe("0229603456,3620");
    const phoneCites = CITES.newtaipei.disability_cert.filter((c) => c.fields.includes("phones"));
    expect(phoneCites.map((c) => c.quote)).toEqual(["聯絡電話:(02)2960-3456 分機3620、3792、3794；(02)29597121分機19、22"]);
    expect(phoneCites.every(inSnapshot)).toBe(true);
    expect(JSON.stringify(nt) + JSON.stringify(CITES.newtaipei.disability_cert)).not.toContain("3644");
  });

  it("修正用到的官方網址都登記了頁面標題", () => {
    const urls = SOURCE_FIXES.flatMap((f) => f.cites.flatMap((c) => c.now.map((n) => n.url)));
    expect(urls.filter((u) => !sourceTitle(u))).toEqual([]);
  });
});
