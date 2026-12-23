// 逐欄出處核對：16 項服務 × 臺北、新北，畫面上的每個欄位都要附官方原文與網址。
// 為什麼有這支：2026-11-08 臺北預防走失手鍊和官網對不起來（只掛一個來源、把「A、B 或 C」拆成兩項、漏了費用）。
// 這支檢查每個縣市每項服務跑四件事：
//   (1) 有內容的欄位（what、first、step1、where、prep、phones、who、later、more、url、alsoUrl）都被 cite 涵蓋，而且 src 是 cite 用到的網址之一；
//   (2) 每段引文逐字出現在該網址的快照（fixtures/sources/）裡，忽略空白；
//   (3) 欄位裡的電話、金額、時間、門牌等數字，都出現在涵蓋該欄位的引文裡；欄位裡的網址出現在引文來源頁；
//   (4) prep 清單：官方寫「A、B 或 C」，畫面上就必須同一項裡有 A、B、C，不能拆開。
// SOURCES_DIR 環境變數可以換成別的快照資料夾（弄壞測試用）。
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { boot, ok, finish } from "./lib.mjs";

const SRC_DIR = process.env.SOURCES_DIR || fileURLToPath(new URL("./fixtures/sources/", import.meta.url));
/* NFKC：官方頁面常夾著相容字（例如「宅」寫成 U+FA04、「至」寫成康熙部首），也有全形標點；比對前兩邊都轉成同一種寫法 */
const nfkc = (s) => String(s).normalize("NFKC");
const strip = (s) => nfkc(s).replace(/\s+/g, "");
const normUrl = (u) => String(u).trim().replace(/\/$/, "");

// ===== 載入快照 =====
const snaps = new Map();
const badSnap = [];
for (const f of fs.readdirSync(SRC_DIR).filter((x) => x.endsWith(".txt"))) {
  const raw = fs.readFileSync(SRC_DIR + f, "utf8");
  const m = raw.match(/^URL: (.+)$/m), cut = raw.indexOf("\n---\n");
  if (!m || cut < 0 || !/^FETCHED: \d{4}-\d{2}-\d{2}$/m.test(raw)) { badSnap.push(f + "（檔頭缺 URL 或 FETCHED）"); continue; }
  const body = raw.slice(cut + 5);
  if (body.length < 200) { badSnap.push(f + "（內容太短）"); continue; }
  snaps.set(normUrl(m[1]), { file: f, raw: body, flat: strip(body) });
}
ok(`快照檔頭都有網址與擷取日、內容不是空的（共 ${snaps.size} 份）`, badSnap.length === 0, badSnap.join(" "));

// ===== 數字比對 =====
const PHONE_RE = /\(?0\d{1,2}\)?[-\s]?\d{3,4}[-\s]?\d{3,4}|0800-?\d{6}/g;
function numsOf(text) {
  let t = nfkc(text).replace(/(?<=\d),(?=\d{3})/g, "");
  const phones = new Set(), nums = new Set();
  t = t.replace(/https?:\/\/[^\s）」，；、]+/g, " ");
  t = t.replace(PHONE_RE, (m) => { phones.add(m.replace(/\D/g, "")); return " "; });
  for (const m of t.matchAll(/\d+/g)) nums.add(m[0].replace(/^0+(?=\d)/, ""));
  return { phones, nums };
}
function quoteNums(q) {
  const t = nfkc(q).replace(/(?<=\d),(?=\d{3})/g, "");
  const nums = new Set();
  for (const m of t.matchAll(/\d+/g)) nums.add(m[0].replace(/^0+(?=\d)/, ""));
  return { nums, digits: strip(q).replace(/\D/g, "") };
}

const FIELDS = ["what", "first", "step1", "where", "prep", "phones", "who", "later", "more", "url", "alsoUrl", "fee", "sites", "form"];
function fieldText(s, c, f) {
  if (f === "what") return c.what || s.what || "";
  if (f === "first") return c.first || "";
  const v = c[f];
  if (v === undefined || v === null) return "";
  if (f === "phones") return v.map((p) => p.n + " " + (p.note || "")).join(" ");
  if (Array.isArray(v)) return v.join(" ");
  return String(v);
}
/* 官方寫「A、B 或 C」：從引文取出這一組選項，每個選項取最後 3 個字當記號。
   括號內的註解先拿掉；編號（1. 2.）、句號、冒號、逗號都當作分組邊界，頓號不是邊界。 */
function orGroups(quote) {
  const q = strip(quote).replace(/\([^)]*\)/g, "");
  const groups = [];
  for (const seg of q.split(/[。;:,\n]|\d+[.、．]/)) {
    if (!seg.includes("或")) continue;
    const parts = seg.split(/[、或]/).filter((x) => x.length >= 3).map((x) => x.slice(-3));
    if (parts.length >= 2) groups.push(parts);
  }
  return groups;
}

// ===== 逐縣市、逐服務 =====
const b = boot();
const CITY_NAME = { taipei: "臺北", newtaipei: "新北" };
let totalCites = 0;
for (const s of b.SVCS) {
  for (const city of ["taipei", "newtaipei"]) {
    const c = (s.city && s.city[city]) || {};
    const label = `${CITY_NAME[city]}「${s.name}」`;
    const present = FIELDS.filter((f) => (f === "what" ? true : c[f] !== undefined && c[f] !== null && (Array.isArray(c[f]) ? c[f].length : String(c[f]).length)));
    const cites = c.cite || [];
    totalCites += cites.length;
    const problems = [];
    // (1) 欄位都被涵蓋、src 是 cite 用到的網址
    const covered = new Set(cites.flatMap((x) => x.fields));
    const unknownField = [...covered].filter((f) => !FIELDS.includes(f));
    if (unknownField.length) problems.push("未知欄位名稱：" + unknownField.join(","));
    const missing = present.filter((f) => !covered.has(f));
    if (missing.length) problems.push("沒有出處的欄位：" + missing.join(","));
    if (!c.src && Object.keys(c).length) problems.push("沒有 src");
    if (c.src && !cites.some((x) => normUrl(x.url) === normUrl(c.src))) problems.push("src 不在 cite 用到的網址裡：" + c.src);
    // (2) 引文逐字在快照
    for (const x of cites) {
      const sn = snaps.get(normUrl(x.url));
      if (!sn) { problems.push("沒有這個網址的快照：" + x.url); continue; }
      if (!x.quote || strip(x.quote).length < 4) { problems.push("引文太短或空白：" + x.fields.join(",")); continue; }
      if (!sn.flat.includes(strip(x.quote))) problems.push(`引文在快照裡找不到（${x.fields.join(",")}）：「${x.quote.slice(0, 30)}…」`);
    }
    // (3) 數字、網址；(4) prep 的「或」
    for (const f of present) {
      const cs = cites.filter((x) => x.fields.includes(f));
      if (!cs.length) continue;
      const text = fieldText(s, c, f);
      const { phones, nums } = numsOf(text);
      const qn = cs.map((x) => quoteNums(x.quote));
      const allNums = new Set(qn.flatMap((q) => [...q.nums])), allDigits = qn.map((q) => q.digits).join("|");
      const badNum = [...nums].filter((n) => !allNums.has(n));
      const badPhone = [...phones].filter((p) => !allDigits.includes(p));
      if (badNum.length) problems.push(`${f} 的數字在引文裡找不到：${badNum.join(",")}`);
      if (badPhone.length) problems.push(`${f} 的電話在引文裡找不到：${badPhone.join(",")}`);
      if (f === "phones") for (const p of c.phones) for (const part of String(p.tel).split(",")) if (part && !allDigits.includes(part)) problems.push(`電話連結 ${p.tel} 的 ${part} 在引文裡找不到`);
      // 網址：欄位文字裡的網址，要等於 cite 的來源頁，或出現在來源頁快照
      const urls = [...text.matchAll(/https?:\/\/[^\s）」，；、]+/g)].map((m) => m[0]);
      for (const u of urls) {
        const pages = cs.map((x) => snaps.get(normUrl(x.url))).filter(Boolean);
        const inPage = cs.some((x) => normUrl(x.url) === normUrl(u)) || pages.some((p) => strip(p.raw).includes(strip(normUrl(u))));
        if (!inPage) problems.push(`${f} 的網址不在來源頁：${u}`);
      }
      if (f === "prep") {
        for (const x of cs) for (const g of orGroups(x.quote)) for (const item of c.prep) {
          const hit = g.filter((p) => item.includes(p));
          if (hit.length && hit.length < g.length) problems.push(`prep 把官方「或」的選項拆開：「${item}」只含 ${hit.join("、")}，官方原文有 ${g.join("、")}`);
        }
      }
    }
    ok(`${label}：${present.length} 個欄位都有出處、引文在快照裡、數字與網址對得上（引文 ${cites.length} 段）`, problems.length === 0, problems.join("；"));
  }
}
ok(`全部引文共 ${totalCites} 段，不是 0`, totalCites > 0);
finish();
