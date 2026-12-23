// 跳題規則、跳過與補答、走失選答、第二層、我的下一步、首頁與瀏覽全部資源。
// 規格正本：FEATURE-MAP.md「白天照顧路徑的 user flow（正本，2026-11-08）」。
import { boot, walk, R, ok, finish, outsideRoster, LTC_APPLY } from "./lib.mjs";

const has = (s, ...ks) => ks.every((k) => (s || "").includes(k));
const NTPC_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
const stepsOf = (b) => b.state().step;
const textOf = (b) => b.pageText();

// ---------- 首頁 ----------
{
  const b = boot();
  const entry = b.$("entry-view");
  ok("首頁：一個主要入口「開始」", [...entry.querySelectorAll(".btn--primary")].length === 1 && b.d.querySelector('#entry [data-act="start"]').textContent.trim() === "開始");
  const links = [...b.d.querySelectorAll("#apply-btns a")].map((a) => [a.textContent, a.getAttribute("href")]);
  ok("首頁：小連結直接線上申請臺北、新北", links.length === 2 && links.some(([t, h]) => t === "臺北市線上申請" && h === LTC_APPLY) && links.some(([t, h]) => t === "新北市線上申請" && h === NTPC_APPLY));
  ok("首頁：小連結「瀏覽全部照顧資源」", b.$("browse-all").textContent.trim() === "瀏覽全部照顧資源");
  const t = textOf(b);
  ok("首頁：沒有右卡、最新消息、待辦、購物清單、「現在最想解決什麼」", !/最新消息|長照 3\.0|加入待辦|我的待辦|購物清單|現在最想解決什麼/.test(t) && !b.d.querySelector("#news, .news, .entry-card:not(#entry-main), #mylist"));
  ok("首頁：沒有 7 張分類卡，也沒有獨立的瀏覽頁", !b.d.querySelector(".cat-card, #cats, #list-view"));
  ok("首頁：開始入口下方直接接「全部照顧資源」篩選與服務清單（研究者 2026-11-08 決定）", !!b.d.querySelector("#entry-view #all-resources") && ["f-city", "f-topic", "f-chan", "f-ltc", "f-district"].every((id) => b.$(id)) && b.d.querySelectorAll("#entry-view #cards .card").length >= 14);
  const order = [...entry.querySelectorAll("#entry, #all-resources")].map((e) => e.id);
  ok("首頁：先是入口，再是全部照顧資源", order.join() === "entry,all-resources");
  ok("頁面程式沒有用 localStorage／sessionStorage 暫存", !/localStorage|sessionStorage/.test(outsideRoster()));
}

// ---------- 每題只在條件成立時出現 ----------
{
  const b = boot(); b.start();
  ok("第 1 題一定問，題目是「目前進行到哪一步？」", stepsOf(b) === "stage" && b.title() === "目前進行到哪一步？");
  ok("第 1 題選項：還沒申請、已申請在等評估、已經有個管師、不確定", ["none", "waiting", "cm", "unsure"].every((v) => b.optEl("stage", v)));
}
{
  const { asked } = walk(boot(), { stage: "cm" });
  ok("第 1 題答「已有個管師」：只問一題，不問縣市", asked.join() === "stage");
}
{
  const { asked } = walk(boot(), { stage: "waiting", city: "taipei" });
  ok("第 1 題答「已申請、在等評估」：只再問縣市", asked.join() === "stage,city");
}
for (const s of ["none", "unsure"]) {
  const { asked } = walk(boot(), { stage: s, dx: "confirmed", life: "rarely", city: "taipei" });
  ok(`第 1 題答「${s === "none" ? "還沒申請" : "不確定"}」：才問確診與日常生活`, asked.join() === "stage,dx,life,city");
}
{
  const { asked } = walk(boot(), { stage: "none", dx: "confirmed", life: "rarely", city: "taipei" });
  ok("第 3 題答「幾乎不用」：不問住院與長輩條件，直接問縣市", !asked.includes("inpatient") && !asked.includes("elder") && asked.at(-1) === "city");
}
for (const l of ["most", "some", "unsure"]) {
  const { asked } = walk(boot(), { stage: "none", dx: "none", life: l, inpatient: "yes", city: "taipei" });
  ok(`第 3 題答「${l}」：問住院；答住院就不問長輩條件`, asked.join() === "stage,dx,life,inpatient,city");
}
{
  const { asked } = walk(boot(), { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  ok("第 2 題答「已確診」：不問長輩條件（第 5 題）", !asked.includes("elder"));
  const u = walk(boot(), { stage: "none", dx: "none", life: "unsure", inpatient: "no", city: "taipei" });
  ok("第 3 題答「不確定」、沒住院：不問長輩條件，直接到結果", !u.asked.includes("elder"));
  const e = walk(boot(), { stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["age65"], city: "taipei" });
  ok("需要幫忙、沒確診、沒住院：問長輩條件，順序是確診、日常生活、住院、長輩條件、縣市", e.asked.join() === "stage,dx,life,inpatient,elder,city");
}

// ---------- 第 4 題沒有跳過；縣市也沒有跳過 ----------
{
  const b = boot(); b.start(); b.opt("stage", "none"); b.act("fnext"); b.opt("dx", "none"); b.act("fnext"); b.opt("life", "most"); b.act("fnext");
  ok("第 4 題（住院）出現，題目是「長輩現在住院中嗎？」", stepsOf(b) === "inpatient" && b.title() === "長輩現在住院中嗎？");
  ok("第 4 題沒有「跳過這題」按鈕", !b.d.querySelector('#form-card [data-act="fskip"]'));
  ok("第 4 題還沒選答案時，「下一題」停用，不能跳過", b.d.querySelector('#form-card [data-act="fnext"]').disabled === true);
  b.opt("inpatient", "no"); b.act("fnext");
  ok("第 5 題（長輩條件）出現，可以跳過", stepsOf(b) === "elder" && !!b.d.querySelector('#form-card [data-act="fskip"]'));
  b.act("fskip");
  ok("第 6 題（縣市）沒有「跳過這題」按鈕，沒選縣市不能前進", stepsOf(b) === "city" && !b.d.querySelector('#form-card [data-act="fskip"]') && b.d.querySelector('#form-card [data-act="fnext"]').disabled === true);
}
// 其餘決策題有跳過按鈕
{
  const b = boot(); b.start();
  const has1 = !!b.d.querySelector('#form-card [data-act="fskip"]');
  b.opt("stage", "none"); b.act("fnext");
  const has2 = !!b.d.querySelector('#form-card [data-act="fskip"]');
  b.opt("dx", "none"); b.act("fnext");
  const has3 = !!b.d.querySelector('#form-card [data-act="fskip"]');
  ok("第 1、2、3 題都有「跳過這題」", has1 && has2 && has3);
}

// ---------- 第 5 題複選 ----------
{
  const b = boot(); b.start(); b.opt("stage", "none"); b.act("fnext"); b.opt("dx", "none"); b.act("fnext"); b.opt("life", "most"); b.act("fnext"); b.opt("inpatient", "no"); b.act("fnext");
  b.opt("elder", "age65"); b.opt("elder", "cert");
  ok("第 5 題複選：65 歲以上與身心障礙證明可以一起選", b.onVals("elder").join() === "age65,cert");
  b.opt("elder", "none");
  ok("第 5 題：選「都不是」會取消其他選項", b.onVals("elder").join() === "none");
  b.opt("elder", "unsure");
  ok("第 5 題：選「不確定」會取消「都不是」", b.onVals("elder").join() === "unsure");
  b.opt("elder", "indigenous");
  ok("第 5 題：再選一種身分會取消「不確定」", b.onVals("elder").join() === "indigenous");
  ok("第 5 題選項是 65 歲以上、原住民 55 歲以上、領有身心障礙證明、都不是、不確定", ["age65", "indigenous", "cert", "none", "unsure"].every((v) => b.optEl("elder", v)) && b.d.querySelectorAll('#form-card [data-fopt="elder"]').length === 5);
}

// ---------- 行政區：結果是共照中心或據點時才加問 ----------
{
  const districtShown = (a) => {
    const b = boot(); b.start();
    for (let g = 0; g < 8 && b.view() === "form-view"; g++) {
      const q = stepsOf(b);
      if (q === "city") { b.selCity("taipei"); return !!b.$("fq-district"); }
      if (q === "elder") { b.opt("elder", a.elder[0]); } else b.opt(q, a[q]);
      b.act("fnext");
    }
    return null;
  };
  ok("縣市題：結果是據點（第 3 列）時加問行政區", districtShown({ stage: "none", dx: "confirmed", life: "rarely" }) === true);
  ok("縣市題：結果是共照中心（第 4 列）時加問行政區", districtShown({ stage: "none", dx: "suspect", life: "rarely" }) === true);
  ok("縣市題：結果是共照中心（第 10 列）時加問行政區", districtShown({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["none"] }) === true);
  ok("縣市題：結果是申請長照（第 8 列）時不問行政區", districtShown({ stage: "none", dx: "confirmed", life: "most", inpatient: "no" }) === false);
  ok("縣市題：結果是 1966（第 5 列）時不問行政區", districtShown({ stage: "none", dx: "none", life: "rarely" }) === false);
  ok("縣市題：已申請在等評估時不問行政區", districtShown({ stage: "waiting" }) === false);
  const b = boot(); b.start(); b.opt("stage", "none"); b.act("fnext"); b.opt("dx", "confirmed"); b.act("fnext"); b.opt("life", "rarely"); b.act("fnext");
  b.selCity("newtaipei");
  ok("縣市題：選了新北市後，行政區下拉列出新北的行政區", [...b.$("fq-district").options].some((o) => o.value === "板橋區") && ![...b.$("fq-district").options].some((o) => o.value === "大安區"));
}

// ---------- 不確定與跳過 ----------
{
  const { b, } = walk(boot(), { stage: "none", dx: "suspect", life: "some", inpatient: "no", city: "taipei", skip: ["elder"] });
  const r = R(b);
  ok("跳過第 5 題：結果是「資料不足」（第 12 列），摘要顯示「未回答」與「補答」", r.row === 12 && has(r.summary, "長輩條件：未回答", "補答"));
  ok("跳過的題目：摘要裡有一顆「補答」按鈕", b.d.querySelectorAll('#r-summary [data-act="edit"][data-q="elder"]').length === 1);
  b.d.querySelector('#r-summary [data-act="edit"][data-q="elder"]').click();
  ok("按「補答」回到該題", b.view() === "form-view" && stepsOf(b) === "elder");
  b.opt("elder", "age65"); b.act("fnext");
  ok("補答長輩條件後直接回結果頁，結果改成第 9 列，「未回答」消失", b.view() === "result-view" && R(b).row === 9 && !R(b).summary.includes("未回答"));
}
{
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei", skip: ["life"] });
  ok("跳過第 3 題（日常生活）：照「需要幫忙但不確定」問住院，沒住院直接到「資料不足」（第 7 列）", R(b).row === 7 && has(R(b).summary, "日常生活：未回答"));
  b.d.querySelector('#r-summary [data-act="edit"][data-q="life"]').click(); b.opt("life", "most"); b.act("fnext");
  ok("補答日常生活答「大部分需要」：長輩已確診，結果改成第 8 列", b.view() === "result-view" && R(b).row === 8);
}
{
  const { b } = walk(boot(), { stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["age65"], city: "taipei", skip: ["dx"] });
  ok("跳過第 2 題（確診）：照「懷疑」處理，結果頁有同時可以做的共照中心，摘要顯示「確診狀況：未回答」", R(b).row === 9 && has(R(b).codo, "共照中心") && has(R(b).summary, "確診狀況：未回答"));
}
// 第 1 題
{
  const { b } = walk(boot(), { stage: "unsure", dx: "none", life: "rarely", city: "taipei" });
  const r = R(b);
  ok("第 1 題答「不確定」：照「還沒申請」走，結果加「如果可能已經申請過，可以先查詢申辦進度」並連到查詢頁", r.row === 5 && has(r.unsure, "如果可能已經申請過，可以先查詢申辦進度") && /applyInquire/.test(b.$("r-unsure").querySelector("a").getAttribute("href")));
  const s = walk(boot(), { stage: "none", dx: "none", life: "rarely", city: "newtaipei", skip: [] });
  ok("第 1 題答「還沒申請」：不加查詢申辦進度的提醒", R(s.b).unsure === null);
  const k = walk(boot(), { dx: "none", life: "rarely", city: "newtaipei", skip: ["stage"] });
  ok("第 1 題跳過：同樣加提醒（新北連到新北查詢頁），摘要顯示「目前進度：未回答」", has(R(k.b).unsure, "可以先查詢申辦進度") && /CaseData/.test(k.b.$("r-unsure").querySelector("a").getAttribute("href")) && has(R(k.b).summary, "目前進度：未回答"));
  const w = walk(boot(), { stage: "waiting", city: "taipei" });
  ok("第 1 題答「已申請在等評估」：不加提醒", R(w.b).unsure === null);
}

// ---------- 走失選答 ----------
{
  const showsLost = (a) => !!R(walk(boot(), a).b).lost;
  ok("走失選答：確診題答「已確診」時出現", showsLost({ stage: "none", dx: "confirmed", life: "rarely", city: "taipei" }));
  ok("走失選答：確診題答「還沒確診但懷疑」時出現", showsLost({ stage: "none", dx: "suspect", life: "rarely", city: "taipei" }));
  ok("走失選答：確診題答「不確定」時出現", showsLost({ stage: "none", dx: "unsure", life: "rarely", city: "taipei" }));
  ok("走失選答：確診題跳過（視為懷疑）時出現", showsLost({ stage: "none", life: "rarely", city: "taipei", skip: ["dx"] }));
  ok("走失選答：確診題答「沒有懷疑」時不出現", !showsLost({ stage: "none", dx: "none", life: "rarely", city: "taipei" }));
  ok("走失選答：已有個管師、已申請（沒問確診題）時不出現", !showsLost({ stage: "cm" }) && !showsLost({ stage: "waiting", city: "taipei" }));
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "rarely", city: "newtaipei", district: "三重區" });
  ok("走失選答：題目是「最近有走失過，或擔心他找不到回家的路嗎？」，預設沒有展開預防走失卡", has(R(b).lost, "最近有走失過，或擔心他找不到回家的路嗎？") && !b.$("lost-card"));
  b.d.querySelector('#lost [data-act="lost"][data-v="no"]').click();
  ok("走失選答：答「沒有」不展開", !b.$("lost-card"));
  b.d.querySelector('#lost [data-act="lost"][data-v="yes"]').click();
  const c = b.$("lost-card") ? b.$("lost-card").textContent : "";
  ok("走失選答（新北三重）：答「有」先出現大字「建議申請預防走失手鍊」和一個按鈕「新北市雲端櫃檯線上申請」（次要樣式，整頁的主要按鈕只有結果那一個），線上送出就算申請手鍊", b.$("lost-title").textContent === "建議申請預防走失手鍊" && b.$("lost-card").querySelectorAll(".btn").length === 1 && b.$("lost-card").querySelectorAll(".btn--primary").length === 0 && b.$("lost-cta").textContent === "新北市雲端櫃檯線上申請" && /Ac110012/.test(b.$("lost-cta").getAttribute("href")) && has(c, "線上送出就算申請手鍊"));
  ok("走失選答：文件、費用、電話收在預設收合的「看細節」裡", !!b.$("lost-card").querySelector("details.fold") && !b.$("lost-card").querySelector("details.fold").open && has(b.$("lost-card").querySelector("details.fold").textContent, "要準備", "費用", "電話"));
  ok("走失選答（新北）：也可以指紋捺印，沒有衛星定位器補助", has(c, "指紋捺印") && !c.includes("衛星定位"));
  const t = walk(boot(), { stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" });
  t.b.d.querySelector('#lost [data-act="lost"][data-v="yes"]').click();
  const tc = t.b.$("lost-card").textContent;
  /* 2026-11-08：官方頁面只寫郵寄或親洽、代收單位，沒有寫「沒有線上申請」，畫面不再寫這句（官方沒寫的話不寫） */
  ok("走失選答（臺北大安）：答「有」寫郵寄申請書、親洽或交給代收單位，申請書直接連官方 ODT，沒有雲端櫃檯", has(tc, "郵寄", "親洽", "代收", "ODT 檔，可用 Word 開啟") && !tc.includes("雲端櫃檯") && !tc.includes("沒有線上申請") && t.b.$("lost-cta").textContent === "下載申請書" && /3fdf54b0-42c9-4e43-b07a-0d52a8c4e066\.odt$/.test(t.b.$("lost-cta").getAttribute("href")));
  ok("走失選答（臺北手鍊卡）：有費用、六個現場發放地點、24 小時協尋電話、兩個官方來源", has(tc, "符合資格者由政府全額補助手鍊製作工本費 250 元與每年 500 元檔案管理費", "大安社福中心 02-2700-0960", "北投老服中心 02-2893-0572", "0800-056789", "臺北市社會局", "臺北市失智症服務網") && t.b.$("lost-card").querySelectorAll(".cite a").length === 2);
  ok("走失選答（臺北）：卡內有要準備的文件、指紋捺印、衛星定位器補助", has(tc, "要準備", "身分證正反面影本", "指紋捺印", "衛星定位器補助"));
}

// ---------- 第二層 ----------
{
  const { b } = walk(boot(), { stage: "none", dx: "none", life: "some", inpatient: "no", elder: ["age65", "cert"], city: "taipei" });
  const l2 = b.$("layer2");
  ok("第二層預設收合，標題在 summary 裡", l2.tagName === "DETAILS" && !l2.open && has(l2.querySelector("summary").textContent, "更多資訊"));
  const names = [...l2.querySelectorAll(".card h3")].map((e) => e.textContent);
  ok("第二層：評估後可能討論的服務（居家、日照、家托、喘息、長照輔具、交通）", ["居家服務", "日間照顧", "家庭托顧", "喘息服務", "長照輔具與居家無障礙改善", "長照交通接送"].every((n) => names.some((x) => x.startsWith(n))), names.join("、"));
  ok("第二層：有白天照顧怎麼選三欄表與補助試算", !!l2.querySelector("#choose3") && !!l2.querySelector("#calc"));
  ok("第二層：有身心障礙證明、聘僱外籍看護", names.some((x) => x.startsWith("身心障礙證明")) && names.some((x) => x.startsWith("聘僱外籍看護")));
  ok("第二層：第 5 題勾了身心障礙證明，才顯示身障輔具", names.some((x) => x.startsWith("身心障礙者輔具費用補助")));
  ok("第二層：特別照顧津貼預設不顯示", !names.some((x) => x.includes("特別照顧津貼")));
  const aid = b.$("l2-aid"); aid.checked = true; aid.dispatchEvent(new b.w.Event("change", { bubbles: true }));
  ok("第二層：切換「長輩有領中低收入老人生活津貼」後才顯示特別照顧津貼", [...b.$("layer2").querySelectorAll(".card h3")].some((e) => e.textContent.includes("特別照顧津貼")));
  const day = b.$("l2-day"); day.value = "helper"; day.dispatchEvent(new b.w.Event("change", { bubbles: true }));
  ok("第二層：切換「白天家裡有誰」選有外籍看護，居家服務標示不能使用，主要結果不變", b.$("layer2").querySelector('.card[data-id="home_care"] .blocked') && R(b).row === 9);
}
{
  const { b } = walk(boot(), { stage: "none", dx: "none", life: "some", inpatient: "no", elder: ["age65"], city: "taipei" });
  ok("第二層：第 5 題沒勾身心障礙證明，不顯示身障輔具", ![...b.$("layer2").querySelectorAll(".card h3")].some((e) => e.textContent.startsWith("身心障礙者輔具費用補助")));
  ok("第二層：第二層以外看不到補助試算與長照服務逐項介紹", !b.$("r-main").textContent.includes("補助試算") && !b.$("r-main").textContent.includes("要不要錢"));
}
{
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "rarely", city: "taipei", district: "大安區" });
  b.$("layer2").open = true; b.$("layer2").dispatchEvent(new b.w.Event("toggle"));
  const l2 = b.$("layer2");
  ok("第 3 列的第二層：有共照中心諮詢（臺北大安）與自費日照（臺北）", has(l2.textContent, "共照中心諮詢", "自費日照", "費用依各中心報准收費"));
}

// ---------- 存下來給家人（分享與列印） ----------
{
  const calls = [];
  const { b } = walk(boot({ pre: (w) => { Object.defineProperty(w.navigator, "share", { value: (d) => { calls.push(d); return Promise.resolve(); }, configurable: true }); w.print = () => calls.push("print"); } }),
    { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  const btns = [...b.d.querySelectorAll("#next-steps button")].map((x) => x.textContent.trim());
  ok("我的下一步：有「傳給家人」與「列印或存成 PDF」兩個按鈕，沒有待辦與購物清單", btns.join() === "傳給家人,列印或存成 PDF" && !/待辦|購物/.test(b.$("next-steps").textContent));
  const txt = b.$("next-text").textContent;
  ok("存下來給家人：標題是「存下來給家人」，內容有現在先做什麼、原因、怎麼做、正式網址與電話（含不方便上網撥 1966）、下一步、資料來源與查核日", b.$("t-next").textContent === "存下來給家人" && has(txt, "照顧長輩的下一步", "現在先做：可以先提出長照申請", "原因：", "怎麼做：", "正式網址與電話：", LTC_APPLY, "不方便上網：撥 1966 申請", "下一步：", "資料來源與查核日：", "查核日 2026-11-0"));
  ok("存下來給家人：內容寫明線上送出才算申請長照，沒有「這一步有沒有提出長照申請」標題", has(txt, "線上送出申請表，才算申請長照。") && !has(txt, "這一步有沒有提出長照申請"));
  b.d.querySelector('#next-steps [data-act="share"]').click();
  ok("我的下一步：瀏覽器支援時，按「傳給家人」叫出系統分享，分享的文字就是上面的內容", calls.length === 1 && calls[0].text === txt);
  b.d.querySelector('#next-steps [data-act="print"]').click();
  ok("我的下一步：按「列印或存成 PDF」呼叫瀏覽器列印", calls.includes("print"));
}
{
  const copied = [];
  const { b } = walk(boot({ pre: (w) => { Object.defineProperty(w.navigator, "clipboard", { value: { writeText: (t) => { copied.push(t); return Promise.resolve(); } }, configurable: true }); } }),
    { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "newtaipei" });
  const label = b.d.querySelector('#next-steps [data-act="share"]').textContent.trim();
  b.d.querySelector('#next-steps [data-act="share"]').click();
  ok("我的下一步：不支援系統分享時，按鈕叫「複製 LINE 懶人包」，按下後複製整份內容", label === "複製 LINE 懶人包" && copied.length === 1 && copied[0] === b.$("next-text").textContent);
  ok("我的下一步：複製後提示到 LINE 貼上", !!b.$("share-hint") && b.$("share-hint").textContent.includes("LINE"));
}

// ---------- 瀏覽全部照顧資源 ----------
{
  const b = boot();
  const hits = [], tops = [];
  b.w.Element.prototype.scrollIntoView = function () { hits.push(this.id); };
  b.w.scrollTo = (x, y) => tops.push([x, y]);
  b.browse();
  ok("瀏覽全部照顧資源：從首頁小連結回到首頁並用 scrollIntoView 捲到「全部照顧資源」標題，不是捲到頁首", b.view() === "entry-view" && hits.includes("all-h") && !tops.some(([x, y]) => x === 0 && y === 0), hits.join() + " / scrollTo " + JSON.stringify(tops));
  ok("瀏覽全部照顧資源：有篩選（縣市、照顧需求、申請方式、是否要先申請長照、行政區）", ["f-city", "f-topic", "f-chan", "f-ltc", "f-district"].every((id) => b.$(id)));
  const names = [...b.d.querySelectorAll("#cards .card h3")].map((e) => e.textContent);
  ok("瀏覽全部照顧資源（臺北）：列出全部服務，含住宿式機構；不放到宅醫療", names.length >= 14 && names.some((n) => n.startsWith("住宿式機構")) && !names.some((n) => n.startsWith("到宅醫療")), names.length + " 項");
  ok("瀏覽全部照顧資源：沒有「加入待辦」按鈕", !b.d.querySelector('#cards [data-act="toggle"]') && !textOf(b).includes("加入待辦"));
  b.cat("預防走失");
  const lost = [...b.d.querySelectorAll("#cards .card h3")].map((e) => e.textContent).join("、");
  ok("瀏覽全部照顧資源：勾選「照顧需求」的預防走失，篩出該分類（預防走失 3 項）", b.d.querySelectorAll("#cards .card").length === 3 && lost.includes("愛的手鍊"));
  b.d.querySelector('#f-city input[value="newtaipei"]').click();
  const nt = [...b.d.querySelectorAll("#cards .card h3")].map((e) => e.textContent).join("、");
  ok("瀏覽全部照顧資源（新北）：不放新北衛星定位器補助", !nt.includes("衛星定位") && b.d.querySelectorAll("#cards .card").length === 2, nt);
  ok("瀏覽全部照顧資源：「長照等級」改成白話「是否要先申請長照」", !b.$("filters").textContent.includes("長照等級") && b.$("filters").textContent.includes("是否要先申請長照"));
}
{
  const { b } = walk(boot(), { stage: "none", dx: "none", life: "rarely", city: "taipei" });
  const hits = [];
  b.w.Element.prototype.scrollIntoView = function () { hits.push(this.id); };
  b.d.querySelector('#r-codo [data-act="browse"]').click();
  ok("第 5 列「瀏覽其他資源」回首頁並捲到「全部照顧資源」標題，可以回到我的結果", b.view() === "entry-view" && hits.includes("all-h") && !b.$("to-result").hidden);
  b.$("to-result").click();
  ok("回到我的結果後結果不變", b.view() === "result-view" && R(b).row === 5);
}

// ---------- 退場功能沒有殘留 ----------
{
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  b.d.querySelector("#layer2").open = true;
  const t = textOf(b);
  ok("結果頁沒有待辦、加入待辦、購物清單、最新消息、「現在最想解決什麼」", !/加入待辦|我的待辦|購物清單|最新消息|現在最想解決什麼/.test(t));
  ok("結果頁沒有題目標題殘留的舊題（津貼題、白天家裡有沒有人題、照顧需求題）", !b.d.querySelector('[data-fopt="topic"], [data-fopt="aid"], [data-fopt="day"]'));
}

finish();
