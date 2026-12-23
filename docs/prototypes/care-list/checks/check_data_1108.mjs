// 資料正確性與個資：網址、電話、禁用詞、沒有手機號碼、沒有暫存、新北資料來源核對。
// 由 check.mjs 的第 5 節（資料正確性與個資）與 check_city.mjs 的第 8 節（新北資料來源核對）搬來；
// 這兩支原本的其餘部分測舊流程（列表、待辦、縣市切換後的行動計畫），移到 retired/。
import fs from "node:fs";
import { boot, ok, finish, html, md, mdNT, json, jd, outsideRoster, root } from "./lib.mjs";

const NT_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
const NT_PROGRESS = "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=124014";
const digits = (s) => String(s).replace(/\D/g, "");
/* 2026-11-08 起官方頁面快照（fixtures/sources/）也是資料來源：網址、電話可以出現在分析檔，也可以出現在快照。
   逐欄出處的引文放在 index.html 的 CITES 區塊，這裡的網址與電話檢查不看那一段（逐段核對由 check_sources_1108.mjs 做）。 */
const SRC_DIR = new URL("./fixtures/sources/", import.meta.url);
const SNAP = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith(".txt")).map((f) => fs.readFileSync(new URL(f, SRC_DIR), "utf8").normalize("NFKC")).join("\n");
const SNAP_FLAT = SNAP.replace(/\s+/g, "");
const inSnap = (x) => SNAP_FLAT.includes(String(x).normalize("NFKC").replace(/\s+/g, ""));


// 5. 資料正確性與個資
{
  const b = boot(); const { SVCS, DATA } = b;
  const ar = Object.fromEntries(jd.action_resources.map((r) => [r.id, r]));
  const C = (id) => SVCS.find((s) => s.id === id).city.taipei;
  ok("居家、日照的申請網址與 1966 來自 json", C("home_care").url === ar.home_care.primary_action_url && ar.home_care.contact_phone === "1966" && C("day_care").url === ar.day_care.primary_action_url);
  ok("家庭托顧電話與 json 相同", C("family_care").phones[0].n === ar.family_care.contact_phone);
  ok("居家、日照的資格寫第 2 級以上，與 json 相同", ar.home_care.eligibility.includes("第 2 級以上") && C("home_care").more[0].includes("第 2 級以上"));
  // 2026-11-07 起也接受雙北申請表分析檔（最新消息的 1966 長照 3.0 連結出自這份）
  // 2026-11-08 起也接受長照服務細項草稿（長照卡逐項介紹的 1966 專業服務、輔具、交通接送頁面出自它的來源清單）
  const src = md + json + mdNT + SNAP + fs.readFileSync(root + "/docs/雙北長照線上申請表_分析_2026-11-07.md", "utf8") + fs.readFileSync(root + "/docs/長照服務細項_白話介紹與試算_草稿_2026-11-08.md", "utf8");
  const urls = [...new Set([...outsideRoster().matchAll(/https?:\/\/[^\s"'<>）」，；、]+/g)].map((m) => m[0]))].filter((u) => !/fonts\.(googleapis|gstatic)\.com|^https?:\/\/$/.test(u));
  // 例外：開放資料集頁、service.taipei，以及新北雲端櫃檯的申辦頁（新北檔只寫檔名 Ac110105.action、Ac110012.action，網域與 Ac124014 同）
  const viaFile = (u) => /^https:\/\/service\.ntpc\.gov\.tw\/eservice\/(Ac\d+\.action)$/.test(u) && src.includes(u.split("/").pop());
  const missing = urls.filter((u) => !src.includes(u) && !viaFile(u) && u !== "https://data.gov.tw/dataset/121283" && u !== "https://data.gov.tw/dataset/88270" && u !== "https://lucide.dev" && u !== "https://service.taipei");
  ok("所有網址都出現在線上線下表或 json（共 " + urls.length + " 個）", missing.length === 0, missing.join(" "));
  ok("service.taipei 出現在線上線下表", md.includes("https://service.taipei"));
  const phones = [...new Set([...outsideRoster().matchAll(/(?<![\d-])(0\d{1,3}-\d{3,4}-?\d{3,4}|1966|1999)(?![\d])/g)].map((m) => m[0]))];
  const badPh = phones.filter((p) => !src.includes(p));
  ok("所有電話都出現在資料來源（" + phones.join(",") + "）", badPh.length === 0, badPh.join(" "));
  const rows = DATA.dayCenters.taipei.rows, blob = JSON.stringify(rows);
  ok("嵌入 68 筆，每筆只有五個欄位", rows.length === 68 && rows.every((r) => Object.keys(r).sort().join(",") === "address,district,name,phone,rating"));
  ok("嵌入資料沒有 09 開頭號碼", rows.every((r) => !r.phone.replace(/\D/g, "").startsWith("09")) && !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(blob) && !/(?<!\d)09\d{8}(?!\d)/.test(blob));
  ok("嵌入資料沒有 @", !blob.includes("@"));
  ok("整份 HTML 沒有 09 開頭手機號碼", !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(html));
  const script = html.slice(html.indexOf("<script>"), html.lastIndexOf("</script>"));
  ok("沒有用 fetch、localStorage、sessionStorage、cookie", !/fetch\(|localStorage|sessionStorage|document\.cookie/.test(script));
  const ban = ["核定", "登記", "主管機關", "爰", "而非", "不僅", "請自行確認", "待確認", "未確認", "打 1966 問", "台北市"];
  // 日照名冊裡有 3 筆機構的法定全名含「台北市」（台北市立心慈善基金會等），照原資料保留，其餘文字必須寫「臺北市」
  /* 「失蹤查尋人口登記聯單」是臺北市社會局預防走失手鍊頁面上的文件名稱，照官方寫法保留 */
  /* 研究者 2026-11-08 決定恢復 FEATURE-MAP 正本用字：「長照等級與服務仍由照管中心核定」「核定長照等級」，只放行這兩句裡的「核定」 */
  const outside = outsideRoster().replace(/人口登記聯單/g, "").replace(/長照等級與服務仍由照管中心核定/g, "").replace(/核定長照等級/g, "");
  const hit = ban.filter((x) => outside.includes(x));
  const inData = ["核定", "登記", "主管機關", "爰", "而非", "不僅"].filter((x) => blob.includes(x));
  ok("禁用詞為 0（名冊以外的文字；名冊資料另查）", hit.length === 0 && inData.length === 0, hit.concat(inData).join(","));
  ok("名冊中含「台北市」的機構名稱為法定全名", rows.filter((c) => c.name.includes("台北市")).every((c) => /台北市(立心|私立)/.test(c.name)), String(rows.filter((c) => c.name.includes("台北市")).length));
  ok("沒有「不是…而是」句型", !/不是[^。\n]{0,30}而是/.test(html));
  ok("沒有 B 走法殘留（分頁、一次確認）", !/一次確認|tab-B|view-B|role="tab"/.test(html));
  ok("「個案管理員」已統一成「個管師」", !outside.includes("個案管理員"));
}

// 8. 新北資料來源核對：網址、電話都出現在新北檔
{
  const b = boot(); const { SVCS } = b;
  const ntObj = JSON.stringify({ city: b.w.eval("CITY.newtaipei"), svc: SVCS.map((s) => Object.fromEntries(Object.entries(s.city.newtaipei).filter(([k]) => k !== "cite"))) });
  const urls = [...new Set([...ntObj.matchAll(/https?:\/\/[^\s"'<>）」，；、\\]+/g)].map((m) => m[0]))];
  const viaFile = (u) => /^https:\/\/service\.ntpc\.gov\.tw\/eservice\/(Ac\d+\.action)$/.test(u) && mdNT.includes(u.split("/").pop());
  const miss = urls.filter((u) => !mdNT.includes(u) && !viaFile(u) && !inSnap(u));
  ok("新北資料裡的每個網址（共 " + urls.length + " 個）都出現在新北檔（Ac 開頭的申辦頁以檔名出現）", miss.length === 0, miss.join(" "));
  ok("長照申請網址 Ac124014 與案件說明頁 CaseData 124014 完整出現在新北檔", mdNT.includes(NT_APPLY) && mdNT.includes(NT_PROGRESS));
  const phoneStrs = [];
  SVCS.forEach((s) => (s.city.newtaipei.phones || []).forEach((p) => phoneStrs.push(p.n)));
  const bad = [...new Set(phoneStrs)].filter((n) => !mdNT.includes(n) && !inSnap(n));
  ok("新北每支電話（共 " + new Set(phoneStrs).size + " 支）的寫法都逐字出現在新北檔", bad.length === 0, bad.join(" | "));
  const loose = [...new Set([...ntObj.matchAll(/\(0\d\)[\d-]+|0\d{1,2}-\d{3,4}-?\d{3,4}|\(0\d\)\d{3}-\d{4}/g)].map((m) => m[0]))].filter((p) => !digits(mdNT).includes(digits(p)) && !digits(SNAP).includes(digits(p)));
  ok("新北資料裡所有長得像市話的數字（含說明文字裡的）都能在新北檔找到", loose.length === 0, loose.join(" "));
  const outside = outsideRoster();
  ok("頁面程式（名冊以外）沒有 09 開頭手機號碼", !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(outside) && !/(?<!\d)09\d{8}(?!\d)/.test(outside));
  ok("整份 HTML（含兩份名冊）手機號碼為 0", !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(html) && !/(?<!\d)09\d{8}(?!\d)/.test(html));
  const emptyNote = [];
  SVCS.forEach((s) => { const c = s.city.newtaipei; const miss = ["step1", "phones", "who", "later", "more", "src", "first"].filter((k) => !c[k]); if (miss.length) emptyNote.push(s.id + " 缺 " + miss.join("、")); });
  console.log("  新北各項沒有資料因此畫面不顯示的欄位：\n   " + emptyNote.join("\n   "));
  ok("新北檔寫「頁面未載」的項目沒有被補上：到宅醫療沒有怎麼申請、電話；衛星定位沒有申請之後", !SVCS.find((s) => s.id === "home_medical").city.newtaipei.step1 && !SVCS.find((s) => s.id === "home_medical").city.newtaipei.phones && !SVCS.find((s) => s.id === "gps").city.newtaipei.later);
  ok("新北用語沒有「頁面未載」「待確認」", !ntObj.includes("頁面未載") && !ntObj.includes("待確認") && !ntObj.includes("未確認"));
}
finish();
