// 結果頁「附近的失智共照中心與據點」名單（UNITS）的資料核對。
// 臺北：對照 data/taipei-dementia-units.json（官方通訊錄，review_status 為 verified）；新北：對照 fixtures 裡 2026-11-08 讀取的共照中心頁副本。
import fs from "node:fs";
import { boot, ok, finish, root, html } from "./lib.mjs";

const b = boot();
const UNITS = b.w.eval("UNITS");
const tpSrc = JSON.parse(fs.readFileSync(root + "/data/taipei-dementia-units.json", "utf8")).units.filter((u) => u.review_status === "verified");
const ntFx = fs.readFileSync(new URL("./fixtures/ntpc_dementia_cc_2026-11-08.md", import.meta.url), "utf8");
const digits = (s) => String(s).replace(/\D/g, "");

// ---------- 臺北 ----------
const districts = Object.keys(UNITS.taipei);
ok("臺北：12 個行政區都有至少一家共照中心與一家據點", districts.length === 12 && districts.every((d) => UNITS.taipei[d].cc.length >= 1 && UNITS.taipei[d].unit.length >= 1), districts.join("、"));
const all = districts.flatMap((d) => ["cc", "unit"].flatMap((k) => UNITS.taipei[d][k].map((u) => ({ ...u, d, k }))));
const miss = all.filter((u) => !tpSrc.some((s) => s.official_name === u.name && s.official_district === u.d && s.type === (u.k === "cc" ? "cc" : "general") && s.phone === u.phone));
ok(`臺北：嵌入的 ${all.length} 筆都能在官方通訊錄 json 找到（名稱、行政區、類型、電話逐字相同）`, miss.length === 0, miss.map((u) => u.name).join("、"));
ok("臺北：沒有手機號碼（09 開頭）", all.every((u) => !digits(u.phone).startsWith("09") && !u.tel.startsWith("09")));
ok("臺北：電話連結都是 0 開頭的市話，分機用逗號接在後面", all.every((u) => /^02\d{8}(,\d+)?$/.test(u.tel)), all.filter((u) => !/^02\d{8}(,\d+)?$/.test(u.tel)).map((u) => u.tel).join());
ok("臺北：只收名稱、電話、服務時間，沒有聯絡人姓名欄位", all.every((u) => Object.keys(u).every((k) => ["name", "phone", "tel", "hours", "d", "k"].includes(k))));

// ---------- 新北 ----------
const nt = UNITS.newtaipei.cc;
ok("新北：共照中心 14 家", nt.length === 14);
ok("新北：每家的名稱逐字出現在 2026-11-08 讀取的共照中心頁副本", nt.every((u) => ntFx.includes(u.name)), nt.filter((u) => !ntFx.includes(u.name)).map((u) => u.name).join("、"));
const lineOf = (name) => ntFx.split("\n").find((l) => l.includes(name)) || "";
ok("新北：每家的行政區就是副本裡地址的行政區", nt.every((u) => lineOf(u.name).includes("新北市" + u.district)), nt.filter((u) => !lineOf(u.name).includes("新北市" + u.district)).map((u) => u.name).join("、"));
ok("新北：每家的電話（區碼、號碼、分機）都和副本相同", nt.every((u) => { const l = lineOf(u.name).split("｜")[2] || ""; const [mainPart, ...exts] = l.split("分機"); const main = digits(mainPart), m = main.length === 8 ? "02" + main : main; return u.tel.split(",")[0] === m && u.tel.split(",").slice(1).join(",") === exts.map((e) => e.split("續轉").map(digits).join(",")).join(","); }), nt.map((u) => u.tel).join(" "));
ok("新北：沒有手機號碼，電話連結是 02 開頭的市話", nt.every((u) => /^02\d{8}(,\d+)*$/.test(u.tel)));
ok("新北：不收據點名單（畫面寫撥 1966 或共照中心詢問附近據點）", !("unit" in UNITS.newtaipei) && html.includes("撥 1966 或共照中心詢問附近據點"));
ok("新北：嵌入資料只有名稱、行政區、電話", nt.every((u) => Object.keys(u).sort().join() === "district,name,phone,tel"));
finish();
