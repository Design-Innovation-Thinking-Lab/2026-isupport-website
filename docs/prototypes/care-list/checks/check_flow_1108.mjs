// 結果表 12 列各一支 jsdom 測試：實際點選題目走到結果頁，斷言主標題、說明句、主要 CTA、同時可以做。
// 規格正本：FEATURE-MAP.md「白天照顧路徑的 user flow（正本，2026-11-08）」結果表與結果頁各區塊。
import { boot, walk, R, outsideLayer2, ok, finish, LTC_APPLY, LTC_PROGRESS } from "./lib.mjs";

const NTPC_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
const NTPC_PROGRESS = "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=124014";
const has = (s, ...ks) => ks.every((k) => (s || "").includes(k));
const run = (answers) => { const b = boot(); const { asked } = walk(b, answers); return { b, r: R(b), asked }; };
const hrefOf = (r) => (r.ctaEl ? r.ctaEl.getAttribute("href") : "");
/* 第一層（第二層以外的整頁）可以出現「長照等級」「n 級」（研究者 2026-11-08 決定保留原詞），出現時必須附「長照等級是什麼」說明（#r-grade，內容要有第 1～8 級與第 2 級以上才能用）；說明本身不計 */
const GRADE_RE = /長照等級|長照需要等級|\d\s*級/;
const noGrade = (b) => {
  const c = b.$("result-view").cloneNode(true);
  const l = c.querySelector("#layer2"); if (l) l.remove();
  const g = c.querySelector("#r-grade"); if (g) g.remove();
  if (!GRADE_RE.test(c.textContent)) return !g;
  const h = b.$("r-grade");
  return !!h && /第 1 級到第 8 級/.test(h.textContent) && /第 2 級以上才能使用長照服務/.test(h.textContent);
};

// ---------- 第 1 列：已有個管師 ----------
{
  const { b, r, asked } = run({ stage: "cm" });
  ok("第 1 列：已經有個管師的家屬，直接看到「直接聯絡你的個管師」，而且不用回答縣市", r.row === 1 && r.title === "直接聯絡你的個管師" && asked.join() === "stage" && !b.$("fq-city"));
  ok("第 1 列：說明句寫由個管師依照顧計畫安排", has(r.lead, "想調整服務或增加項目", "依照顧計畫安排"));
  ok("第 1 列：主要按鈕是「準備聯絡個管師」，怎麼做裡有找不到聯絡方式時撥 1966", r.cta === "準備聯絡個管師" && has(r.how, "撥 1966", "個管師"));
  ok("第 1 列：同時可以做只有一張，是「看可能討論的服務」", has(r.codo, "看可能討論的服務") && b.d.querySelectorAll("#r-main .codo-card").length === 1);
  ok("第 1 列：按鈕下方寫不用重新申請長照", has(r.applied, "不用重新申請長照"));
  ok("第 1 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
}

// ---------- 第 2 列：已申請、在等評估 ----------
for (const [city, name] of [["taipei", "臺北"], ["newtaipei", "新北"]]) {
  const { b, r, asked } = run({ stage: "waiting", city });
  ok(`第 2 列（${name}）：已申請在等評估的家屬，只被問縣市就看到「已提出申請，準備接受到府評估」`, r.row === 2 && r.title === "已提出申請，準備接受到府評估" && asked.join() === "stage,city");
  ok(`第 2 列（${name}）：說明句要家屬評估時把日常需要幫忙的地方說清楚`, has(r.lead, "評估時", "日常需要幫忙的地方說清楚"));
  if (city === "taipei") ok("第 2 列（臺北）：說明句寫一般案件 24 小時內來電", has(r.lead, "一般案件", "24 小時內來電"));
  else ok("第 2 列（新北）：說明句只寫可以查詢申辦進度，不寫天數", has(r.lead, "可以查詢申辦進度") && !r.lead.includes("24 小時") && !/\d+\s*天/.test(r.lead));
  ok(`第 2 列（${name}）：主要按鈕「查詢申辦進度」連到該市查詢頁`, r.cta === "查詢申辦進度" && hrefOf(r) === (city === "taipei" ? LTC_PROGRESS : NTPC_PROGRESS));
  ok(`第 2 列（${name}）：同時可以做是撥 1966，只有一張`, has(r.codo, "撥 1966") && b.d.querySelectorAll("#r-main .codo-card").length === 1);
  ok(`第 2 列（${name}）：寫明已經申請了、不用再申請`, has(r.applied, "已經申請了，不用再申請"));
  ok(`第 2 列（${name}）：第一層出現長照等級字樣時附有說明；沒出現就不放說明`, noGrade(b));
}

// ---------- 第 3 列：幾乎不用幫忙＋已確診 → 失智據點 ----------
{
  const { b, r } = run({ stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" });
  ok("第 3 列（臺北大安）：確診、生活自理的家屬，看到「先聯絡附近的失智據點」", r.row === 3 && r.title === "先聯絡附近的失智據點");
  ok("第 3 列：說明句寫據點服務極輕度至輕度失智的長輩、會再確認資格；以後需要人幫忙再申請長照寫在怎麼做", has(r.lead, "極輕度至輕度失智", "會再確認資格") && has(r.how, "再線上申請長照"));
  ok("第 3 列（臺北）：主要按鈕「打給據點」，撥的是大安區名單裡的電話", r.cta === "打給據點" && /^tel:\d/.test(hrefOf(r)));
  const n = b.d.querySelectorAll("#r-near li").length;
  ok("第 3 列（臺北大安）：附近列 1～3 家據點電話", n >= 1 && n <= 3 && has(r.near, "附近的失智據點（大安區）"), "家數 " + n);
  ok("第 3 列：按鈕下方寫打給據點不算申請長照", has(r.applied, "打給據點不算申請長照"));
  ok("第 3 列：同時可以做沒有卡片，共照中心諮詢與自費日照放第二層", !r.codo && has(b.$("layer2").textContent, "共照中心諮詢", "自費日照"));
  ok("第 3 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
}
{
  const { b, r } = run({ stage: "none", dx: "confirmed", life: "rarely", city: "newtaipei", district: "板橋區" });
  ok("第 3 列（新北板橋）：據點名單不收錄，寫「撥 1966 或共照中心詢問附近據點」，按鈕是撥 1966", r.row === 3 && has(r.near, "撥 1966 或共照中心", "詢問附近據點") && has(r.cta, "1966", "據點") && hrefOf(r) === "tel:1966");
  ok("第 3 列（新北）：第二層沒有自費日照（新北沒有查核過的依據）", !b.$("layer2").textContent.includes("自費日照"));
}

// ---------- 第 4 列：幾乎不用幫忙＋懷疑或不確定 → 共照中心 ----------
for (const dx of ["suspect", "unsure"]) {
  const { b, r } = run({ stage: "none", dx, life: "rarely", city: "taipei", district: "文山區" });
  ok(`第 4 列（臺北文山，確診題答「${dx === "suspect" ? "還沒確診但懷疑" : "不確定"}」）：看到「先聯絡附近的失智共照中心」`, r.row === 4 && r.title === "先聯絡附近的失智共照中心");
  ok("第 4 列：說明句寫還沒確診也可以聯絡、協助完成就醫診斷；按鈕下方寫這通電話不算申請長照；怎麼做寫以後需要人幫忙再申請長照", has(r.lead, "還沒確診也可以聯絡", "協助完成就醫診斷") && has(r.applied, "這通電話不算申請長照") && has(r.how, "再線上申請長照"));
  ok("第 4 列：主要按鈕「打給共照中心」，附近列 1～3 家", r.cta === "打給共照中心" && b.d.querySelectorAll("#r-near li").length >= 1 && b.d.querySelectorAll("#r-near li").length <= 3);
  ok("第 4 列：沒有同時可以做", !r.codo);
}
{
  const { r } = run({ stage: "none", dx: "suspect", life: "rarely", city: "newtaipei", district: "板橋區" });
  ok("第 4 列（新北板橋）：名單有亞東紀念醫院，按鈕打給共照中心", r.row === 4 && has(r.near, "亞東紀念醫院") && r.cta === "打給共照中心" && hrefOf(r) === "tel:0277282529");
  const o = run({ stage: "none", dx: "suspect", life: "rarely", city: "newtaipei", district: "蘆洲區" });
  ok("第 4 列（新北蘆洲，名單沒有這一區）：備援撥 1966，按鈕仍寫共照中心", has(o.r.cta, "撥打 1966", "共照中心") && hrefOf(o.r) === "tel:1966" && has(o.r.near, "撥 1966"));
  const t = run({ stage: "none", dx: "suspect", life: "rarely", city: "taipei" });
  ok("第 4 列（臺北沒選行政區）：備援 1999 轉 1875", has(t.r.cta, "1999 轉 1875") && hrefOf(t.r) === "tel:1999,1875");
}

// ---------- 第 5 列：幾乎不用幫忙＋沒有懷疑 ----------
{
  const { b, r } = run({ stage: "none", dx: "none", life: "rarely", city: "taipei" });
  ok("第 5 列：日常生活自理又沒有懷疑失智，標題寫「長照可能還不是最優先的事」", r.row === 5 && has(r.title, "長照可能還不是最優先的事"));
  ok("第 5 列：說明句寫仍擔心就撥 1966", has(r.lead, "如果仍擔心", "撥 1966"));
  ok("第 5 列：只有一個按鈕「撥打 1966」，說明與怎麼做不再提線上申請", r.cta === "撥打 1966" && hrefOf(r) === "tel:1966" && !r.cta2 && !has(r.lead + r.how, "線上申請"));
  ok("第 5 列：同時可以做是「瀏覽其他資源」，只有一張", has(r.codo, "瀏覽其他資源") && b.d.querySelectorAll("#r-main .codo-card").length === 1);
  ok("第 5 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
}

// ---------- 第 6 列：住院中 → 出院準備 ----------
{
  const { b, r } = run({ stage: "none", dx: "suspect", life: "most", inpatient: "yes", city: "taipei" });
  ok("第 6 列（臺北）：住院中的家屬，看到「先請醫院的出院準備小組協助申請長照」", r.row === 6 && r.title === "先請醫院的出院準備小組協助申請長照");
  ok("第 6 列：說明句寫出院前協助完成評估、判斷是否屬 PAC 收案對象，長照等級與服務仍由照管中心核定（附長照等級說明）", has(r.lead, "出院前協助完成評估", "PAC", "收案對象", "長照等級與服務仍由照管中心核定") && !!b.$("r-grade"));
  ok("第 6 列：主要按鈕「向病房護理站詢問」，怎麼做有出院準備小組、撥 1966 與怎麼開口", r.cta === "向病房護理站詢問" && has(r.how, "出院準備小組", "撥 1966", "可以這樣開口"));
  ok("長照等級說明：結果頁、長照區塊開頭、服務詳情都有「長照等級是什麼」，分享文字也附上", !!b.$("r-grade") && !!b.d.querySelector('[data-intro="grade"]') && [...b.d.querySelectorAll("dl.facts dt")].some((x) => x.textContent === "長照等級是什麼") && /長照等級是什麼：長照需要等級分成第 1 級到第 8 級/.test(b.$("next-steps").textContent));
  ok("第 6 列：按鈕下方寫由醫院協助提出長照申請", has(r.applied, "由醫院協助提出長照申請"));
  ok("第 6 列：懷疑失智時，下方卡片是還沒確診可以聯絡共照中心，備援 1999 轉 1875 並說明它是什麼", has(r.codo, "還沒確診", "共照中心", "就醫診斷", "1999 轉 1875 是臺北市失智症服務網的單一窗口") && b.d.querySelectorAll("#r-main .codo-card").length === 1);
  ok("第 6 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
  const n = run({ stage: "none", dx: "confirmed", life: "some", inpatient: "yes", city: "newtaipei" });
  ok("第 6 列（新北，已確診）：沒有同時可以做", n.r.row === 6 && !n.r.codo);
  const u = run({ stage: "none", dx: "unsure", life: "some", inpatient: "yes", city: "newtaipei" });
  ok("第 6 列（新北，確診不確定）：同時可以做的備援是 1966", has(u.r.codo, "共照中心") && has(u.r.codo, "1966"));
}

// ---------- 第 7 列：不確定是否需要幫忙＋沒住院 ----------
{
  const { b, r, asked } = run({ stage: "none", dx: "suspect", life: "unsure", inpatient: "no", city: "taipei" });
  ok("第 7 列：不確定日常生活需不需要幫忙、沒住院，標題「資料不足，先打 1966 確認」，而且不再問長輩條件", r.row === 7 && r.title === "資料不足，先打 1966 確認" && !asked.includes("elder"));
  ok("第 7 列：說明句寫還不確定需不需要幫忙，1966 可以說明", has(r.lead, "還不確定長輩需不需要幫忙", "1966"));
  ok("第 7 列：只有一個按鈕「撥打 1966」，說明與怎麼做不再提線上申請", r.cta === "撥打 1966" && !r.cta2 && !b.$("r-cta-2") && !has(r.lead + r.how, "線上申請"));
  ok("第 7 列：懷疑失智時，同時可以做是聯絡共照中心", has(r.codo, "共照中心"));
}

// ---------- 第 8 列：需要幫忙＋沒住院＋已確診 ----------
for (const [city, name] of [["taipei", "臺北"], ["newtaipei", "新北"]]) {
  const { b, r, asked } = run({ stage: "none", dx: "confirmed", life: "most", inpatient: "no", city });
  ok(`第 8 列（${name}）：已確診、需要幫忙、沒住院，標題「可以先提出長照申請，等待到府評估」，不再問長輩條件`, r.row === 8 && r.title === "可以先提出長照申請，等待到府評估" && !asked.includes("elder"));
  ok(`第 8 列（${name}）：說明句用白話寫已確診、符合申請長照的身分，能不能使用服務由照管中心評估`, has(r.lead, "已確診失智症", "符合申請長照的身分", "由照管中心評估"));
  ok(`第 8 列（${name}）：只有一個按鈕「線上申請長照」連到該市申請頁；不方便上網撥 1966 只在怎麼做出現一次`, r.cta === "線上申請長照" && hrefOf(r) === (city === "taipei" ? LTC_APPLY : NTPC_APPLY) && !r.cta2 && (r.how.match(/1966/g) || []).length === 1 && has(r.how, "不方便上網"));
  ok(`第 8 列（${name}）：怎麼做寫線上申請要注意的事與申請表要勾的格子，並說明勾的是想要的服務`, has(r.how, "線上申請", "申請表要勾的格子", "勾的是想要的服務"));
  ok(`第 8 列（${name}）：下一步有電訪、到家評估、個管師擬照顧計畫、服務開始，並寫送出申請不代表已經能用服務`, has(r.after, "到家評估", "個管師擬定照顧計畫", "服務開始", "送出申請還不代表已經能用服務"));
  ok(`第 8 列（${name}）：沒有同時可以做`, !r.codo);
  ok(`第 8 列（${name}）：第一層出現長照等級字樣時附有說明；沒出現就不放說明`, noGrade(b));
  if (city === "taipei") ok("第 8 列（臺北）：寫線上申請要用 email、一般案件 24 小時內來電、勾「居家服務」", has(r.how, "email", "「居家服務」") && has(r.after, "24 小時內來電"));
  else ok("第 8 列（新北）：寫線上送出有案件編號與查詢碼、勾「照顧服務(居家服務/日間照顧/家庭托顧)」", has(r.how, "案件編號", "查詢碼", "「照顧服務(居家服務/日間照顧/家庭托顧)」"));
}

// ---------- 第 9 列：需要幫忙＋沒住院＋沒確診＋身分至少一項 ----------
{
  const { b, r, asked } = run({ stage: "none", dx: "none", life: "some", inpatient: "no", elder: ["age65", "cert"], city: "taipei" });
  ok("第 9 列：沒確診但長輩 65 歲以上，標題「可以先提出長照申請，等待到府評估」，有問長輩條件", r.row === 9 && r.title === "可以先提出長照申請，等待到府評估" && asked.includes("elder"));
  ok("第 9 列：說明句用白話寫初步符合申請長照的身分，能不能使用由照管中心評估", has(r.lead, "初步符合申請長照的身分", "由照管中心評估"));
  ok("第 9 列：主要按鈕線上申請長照；沒有懷疑失智時沒有同時可以做", r.cta === "線上申請長照" && !r.codo);
  const s = run({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["indigenous"], city: "newtaipei" });
  ok("第 9 列（新北，懷疑失智）：下方卡片是還沒確診可以聯絡共照中心，主要按鈕連新北申請頁", s.r.row === 9 && has(s.r.codo, "還沒確診", "共照中心", "就醫診斷") && hrefOf(s.r) === NTPC_APPLY);
  ok("第 9 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
}

// ---------- 第 10 列：需要幫忙＋沒住院＋懷疑或不確定＋身分都不是 ----------
for (const dx of ["suspect", "unsure"]) {
  const { b, r } = run({ stage: "none", dx, life: "most", inpatient: "no", elder: ["none"], city: "taipei", district: "中山區" });
  ok(`第 10 列（臺北中山，確診題答「${dx === "suspect" ? "懷疑" : "不確定"}」）：標題「先聯絡失智共照中心，完成診斷」`, r.row === 10 && r.title === "先聯絡失智共照中心，完成診斷");
  ok("第 10 列：說明句用白話寫目前還不符合申請長照的身分，確診失智症後就符合", has(r.lead, "還不符合申請長照的身分", "確診失智症後就符合"));
  ok("第 10 列：主要按鈕「打給共照中心」，附近列 1～3 家，沒有同時可以做", r.cta === "打給共照中心" && b.d.querySelectorAll("#r-near li").length >= 1 && !r.codo);
}

// ---------- 第 11 列：需要幫忙＋沒住院＋沒有懷疑＋身分都不是 ----------
{
  const { b, r } = run({ stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["none"], city: "newtaipei" });
  ok("第 11 列：沒有懷疑失智、長輩條件都不是，標題「目前缺少申請身分條件，先打 1966 確認」", r.row === 11 && r.title === "目前缺少申請身分條件，先打 1966 確認");
  ok("第 11 列：說明句寫由 1966 說明有沒有其他可以申請的方式", has(r.lead, "由 1966 說明有沒有其他可以申請的方式"));
  ok("第 11 列：主要按鈕撥打 1966，同時可以做是「瀏覽其他資源」", r.cta === "撥打 1966" && has(r.codo, "瀏覽其他資源"));
  ok("第 11 列：第一層出現長照等級字樣時附有說明；沒出現就不放說明", noGrade(b));
}

// ---------- 第 12 列：需要幫忙＋沒住院＋沒確診＋身分不確定 ----------
for (const [label, extra] of [["長輩條件答不確定", { elder: ["unsure"] }], ["長輩條件跳過", { skip: ["elder"] }]]) {
  const { r } = run({ stage: "none", dx: "suspect", life: "some", inpatient: "no", city: "taipei", ...extra });
  ok(`第 12 列（${label}）：標題「資料不足，先打 1966 確認」`, r.row === 12 && r.title === "資料不足，先打 1966 確認");
  ok("第 12 列：說明句寫符不符合申請身分還不確定，1966 可以確認", has(r.lead, "符不符合申請身分還不確定", "1966"));
  ok("第 12 列：只有一個按鈕「撥打 1966」；懷疑失智時同時可以做是共照中心", r.cta === "撥打 1966" && !r.cta2 && !has(r.lead + r.how, "線上申請") && has(r.codo, "共照中心"));
}

// ---------- 結果頁共通 ----------
{
  const { b, r } = run({ stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  ok("結果頁只有一個行動當主標題：頁面上只有一個 h2 的結果標題，說明句不做醒目徽章", b.d.querySelectorAll("#r-main h2").length === 1 && !b.d.querySelector("#r-main .badge, #r-main .flag"));
  ok("結果頁第二層預設收合", r.layer2 && r.layer2.tagName === "DETAILS" && !r.layer2.open);
  ok("結果頁按鈕下方有一句「算不算申請長照」，沒有「這一步有沒有提出長照申請」這類標題", has(r.applied, "申請長照") && !has(r.applied, "這一步有沒有"));
}

finish();
