// 長照服務逐項介紹（四件事）、補助試算、LTC_RATES 數字：2026-11-08 user flow 改版後放在結果頁第二層。
// 由 check_home_1108.mjs 的第 4、5、5b、6 節搬來，改成先走到結果頁（第 8 列，臺北或新北）再展開第二層。
// 原本那支檔案（首頁、日常生活題、兩區塊排序）測的是已退場的流程，移到 retired/。
import { boot, walk, ok, finish, html } from "./lib.mjs";

const text = (el) => (el ? el.textContent : "");
/* 走到結果頁第 8 列（已確診、需要幫忙、沒住院），展開第二層 */
const L2 = (city = "taipei") => {
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city });
  b.$("layer2").open = true; b.$("layer2").dispatchEvent(new b.w.Event("toggle"));
  return b;
};
const setSel = (b, id, v) => { const s = b.$(id); s.value = v; s.dispatchEvent(new b.w.Event("change", { bubbles: true })); };
const calc = (b, { level = "", ident, foreign }) => {
  setSel(b, "calc-level", String(level));
  if (ident) setSel(b, "calc-ident", ident);
  if (foreign !== undefined) setSel(b, "calc-foreign", foreign ? "yes" : "no");
  return b;
};
const rowText = (b, svc) => text(b.d.querySelector(`#calc [data-svc="${svc}"]`));
const cap = (b) => text(b.d.querySelector("#calc .calc-cap b"));

/* 草稿表格的數字，測試這邊獨立寫一份（不從 index.html 取），用來比對 LTC_RATES 與畫面 */
const DRAFT = {
  quota: { 2: 10020, 3: 15460, 4: 18580, 5: 24100, 6: 28070, 7: 32090, 8: 36180 }, // 表 2-1
  dayGeneral: { 2: 108, 3: 134, 4: 147, 5: 167, 6: 180, 7: 193, 8: 205 },           // 草稿第一部分日間照顧「一般戶自付」
  familyGeneral: { 2: 100, 3: 121, 4: 125, 5: 140, 6: 153, 7: 156, 8: 166 },         // 家庭托顧
  dayMid: { 2: 33, 8: 64 },                                                          // 第二類 5%：2 級 33 元，8 級 64 元
};
const LEVELS = [2, 3, 4, 5, 6, 7, 8];

// ===== 4. 申請長照區塊：逐項介紹 =====
{
  const b = L2(); const { d } = b;
  const rows = [...d.querySelectorAll("#ltc-rows > .card, #ltc-rows > .svc-extra")];
  const names = rows.map((r) => text(r.querySelector("h3")).replace(/有人到家幫忙|白天到日照中心|白天到托顧家庭|就醫/g, ""));
  ok("申請長照區塊列 8 項長照服務，每項一列：居家、日照、家托、小規模多機能、專業服務、喘息、長照輔具、交通接送", rows.length === 8 && names.join("|") === "居家服務|日間照顧|家庭托顧|小規模多機能|專業服務|喘息服務|長照輔具與居家無障礙改善|長照交通接送", names.join("|"));
  ok("每一列都有「能幫你做什麼」，只寫一句（只有一個句號）", rows.every((r) => { const w = text(r.querySelector(".card-what")); return w.endsWith("。") && w.split("。").length === 2; }));
  ok("每一列都有可以點開的說明，預設收合，摘要是「看資格、申請方式與費用」", rows.every((r) => { const f = r.querySelector("details.fold"); return f && !f.open && text(f.querySelector("summary")) === "看資格、申請方式與費用"; }));
  ok("展開後看得到四件事：我能不能申請／怎麼申請／要不要錢／具體多少錢，每件都有內容", rows.every((r) => { const dts = [...r.querySelectorAll("details.fold .facts > div")].filter((x) => x.dataset.k !== "src" && x.dataset.k !== "extra"); return dts.map((x) => text(x.querySelector("dt"))).join("|") === "我能不能申請|怎麼申請|要不要錢|具體多少錢" && dts.every((x) => text(x.querySelector("dd")).length > 10); }));
  const t = (id) => text(d.querySelector(`#ltc-rows [data-id="${id}"] details`) || d.querySelector(`#ltc-rows [data-ltc-info="${id}"] details`));
  ok("具體多少錢寫的是草稿的數字：居家協助沐浴 325 元自付 52 元、日照 3 級自付 134 元、家托 3 級自付 121 元", t("home_care").includes("協助沐浴及洗頭 325 元，自付 52 元") && t("day_care").includes("3 級 134 元") && t("family_care").includes("3 級 121 元"));
  ok("小規模多機能與專業服務兩項也有四件事和具體金額（夜間住宿 2,000 元自付 320 元；困擾行為照護 3 次 4,500 元自付 720 元）", t("small_multi").includes("2,000 元，一般戶自付 320 元") && t("professional").includes("困擾行為照護 3 次 4,500 元，自付 720 元"));
  ok("輔具與喘息：輔具第一組 40,000 元、第二組 60,000 元；喘息 2 至 6 級 32,340 元、7、8 級 48,510 元", t("aids_ltc").includes("第一組 40,000 元") && t("aids_ltc").includes("第二組 60,000 元") && t("respite").includes("2 至 6 級 32,340 元") && t("respite").includes("7、8 級 48,510 元"));
  const sec = text(d.querySelector("#ltc-rows"));
  ok("內容沒有「請自行確認」「打 1966 問」，也沒有 PDF 連結", !/請自行確認|打 1966 問|\.pdf/i.test(sec) && ![...d.querySelectorAll("#ltc-bundle a")].some((a) => /\.pdf/i.test(a.getAttribute("href"))));
  ok("到宅沐浴車放在居家服務裡（評估 5 至 8 級才能用、一次 2,200 元自付 352 元）", t("home_care").includes("到宅沐浴車") && t("home_care").includes("5 至 8 級") && t("home_care").includes("2,200 元，自付 352 元"));
  // 展開狀態在重新排版後保留（改試算輸入會重畫整個結果區）
  const f = d.querySelector('#ltc-rows [data-id="day_care"] details.fold:not(.near)') || d.querySelector('#ltc-rows [data-id="day_care"] details[data-okey="ltc-day_care"]');
  f.open = true; f.dispatchEvent(new b.w.Event("toggle"));
  setSel(b, "calc-level", "3");
  ok("展開日照那列後改試算的等級，日照那列仍是展開的", d.querySelector('#ltc-rows [data-okey="ltc-day_care"]').open === true);
  const ntT = text(L2("newtaipei").d.querySelector('#ltc-rows [data-id="transport"] details'));
  ok("新北市：交通接送寫新北的數字（每月補助上限 1,840 元、一般戶 27%）", ntT.includes("1,840 元") && ntT.includes("27%") && !ntT.includes("1,680"));
  const tpT = text(d.querySelector('#ltc-rows [data-id="transport"] details'));
  ok("臺北市：交通接送寫臺北的數字（每月補助上限 1,680 元、一般戶 30%）", tpT.includes("1,680 元") && tpT.includes("30%"));
}

// ===== 5. 補助試算 =====
{
  const b = L2(); const { d } = b;
  const bundle = d.querySelector("#ltc-bundle");
  ok("補助試算放在第二層長照服務區塊底部：在逐項介紹之後，是區塊的一部分", bundle.contains(b.$("calc")) && b.$("ltc-rows").compareDocumentPosition(b.$("calc")) & 4);
  ok("三個輸入：評估後的等級（第一項「還沒評估，先看各等級」）、經濟身分（不知道／低收入戶或中低收入戶／領津貼或身障生活補助／以上都不是）、有沒有聘外籍看護", [...b.$("calc-level").options].map((o) => o.textContent).join("|") === "還沒評估，先看各等級|第 2 級|第 3 級|第 4 級|第 5 級|第 6 級|第 7 級|第 8 級" && [...b.$("calc-ident").options].map((o) => o.textContent).join("|") === "不知道|家裡是低收入戶或中低收入戶（第一類，自付 0）|長輩領中低收入老人生活津貼或身心障礙者生活補助（第二類）|以上都不是（一般戶，第三類）" && [...b.$("calc-ident").options].map((o) => o.value).join() === "unknown,class1,class2,class3" && [...b.$("calc-foreign").options].map((o) => o.textContent).join("|") === "沒有|有");
  ok("結果下方固定寫「實際資格與費用以照管中心的評估結果為準」", text(b.$("calc-disclaimer")).includes("實際資格與費用以照管中心的評估結果為準") && b.$("calc").lastElementChild === b.$("calc-disclaimer"));

  // 算例 1：一般戶、3 級、日照全日
  calc(b, { level: 3, ident: "class3", foreign: false });
  ok("算例 1：一般戶 3 級，日間照顧全日每次自付 134 元，旁邊並列每月補助上限 15,460 元", rowText(b, "day").includes("134 元") && cap(b) === "15,460 元" && b.$("calc").querySelector(".calc-out").contains(b.$("calc").querySelector(".calc-cap")), rowText(b, "day") + " / " + cap(b));
  ok("算例 1：家庭托顧全日自付 121 元；居家常用項目：協助沐浴及洗頭 52 元、餐食照顧 49 元、基本身體清潔 41 元、陪同就醫 109 元", rowText(b, "family").includes("121 元") && text(d.querySelector('#calc [data-code="BA07"]')).includes("52 元") && text(d.querySelector('#calc [data-code="BA05"]')).includes("49 元") && text(d.querySelector('#calc [data-code="BA01"]')).includes("41 元") && text(d.querySelector('#calc [data-code="BA14"]')).includes("109 元"));
  // 算例 2：中低收入戶
  calc(b, { level: 3, ident: "class2" });
  ok("算例 2：第二類（長輩領中低收入老人生活津貼或身障生活補助）3 級，日間照顧全日自付 42 元（840×5%）", rowText(b, "day").includes("42 元") && !rowText(b, "day").includes("134"), rowText(b, "day"));
  calc(b, { level: 3, ident: "class1" });
  ok("選「家裡是低收入戶或中低收入戶」（第一類）：日照、家托、居家各項自付都是 0 元", [rowText(b, "day"), rowText(b, "family"), ...[...d.querySelectorAll('#calc [data-code]')].map((x) => text(x))].every((t) => /每次自付 0 元/.test(t)) && d.querySelectorAll('#calc [data-code]').length === 4, rowText(b, "day"));
  ok("第二類選項旁有一句小字：「領津貼的人有一部分屬第一類、不用付，實際以照管中心認定為準。」", text(b.$("calc-ident-note")) === "領津貼的人有一部分屬第一類、不用付，實際以照管中心認定為準。" && b.$("calc-ident-note").classList.contains("hint") && b.$("calc-ident-note").parentElement === b.$("calc-ident").parentElement);
  // 算例 3：外籍看護家庭
  calc(b, { level: 5, ident: "class3", foreign: true });
  ok("算例 3：外籍看護家庭 5 級，每月上限 7,230 元（24,100 的 30%）", cap(b) === "7,230 元", cap(b));
  ok("外籍看護家庭：居家服務標「不能使用」，沒有居家的金額，並寫外看空窗期例外", !!d.querySelector('#calc [data-svc="home"].is-blocked') && text(d.querySelector('#calc [data-svc="home"]')).includes("不能使用") && d.querySelectorAll('#calc [data-code]').length === 0 && text(b.$("calc")).includes("申請外籍看護期間") && text(b.$("calc")).includes("視同沒聘"));
  ok("外籍看護家庭仍顯示日照、家托的自付（日照 5 級 167 元）", rowText(b, "day").includes("167 元") && rowText(b, "family").includes("140 元"));
  calc(b, { level: 5, foreign: false });
  ok("改回沒有外籍看護：每月上限回到 24,100 元，居家項目回來", cap(b) === "24,100 元" && d.querySelectorAll('#calc [data-code]').length === 4);

  // 還沒評估：2～8 級各一列
  calc(b, { level: "", ident: "class3", foreign: false });
  const trs = [...d.querySelectorAll("#calc .calc-table tbody tr")];
  ok("還沒評估：列出第 2 至 8 級各一列，每列有每月補助上限、日照全日自付、家托全日自付", trs.length === 7 && trs.map((r) => r.dataset.level).join() === "2,3,4,5,6,7,8" && trs.every((r) => r.querySelectorAll("td").length === 3));
  const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " 元";
  ok("一般戶各等級的數字都和草稿相同（每月上限、日照、家托；5 級日照 1,045×16%＝167.2 捨去成 167）", trs.every((r) => { const n = Number(r.dataset.level); return text(r.querySelector('[data-col="cap"]')) === money(DRAFT.quota[n]) && text(r.querySelector('[data-col="day"]')) === money(DRAFT.dayGeneral[n]) && text(r.querySelector('[data-col="family"]')) === money(DRAFT.familyGeneral[n]); }));
  calc(b, { ident: "class2" });
  const tr2 = [...d.querySelectorAll("#calc .calc-table tbody tr")];
  ok("第二類：2 級日照全日 33 元、8 級 64 元（草稿數字）", text(tr2[0].querySelector('[data-col="day"]')) === money(DRAFT.dayMid[2]) && text(tr2[6].querySelector('[data-col="day"]')) === money(DRAFT.dayMid[8]));
  calc(b, { ident: "class3", foreign: true });
  const tr3 = [...d.querySelectorAll("#calc .calc-table tbody tr")];
  ok("還沒評估＋外籍看護家庭：每月上限欄都是各級的 30%（5 級 7,230 元、8 級 10,854 元），居家服務標不能使用", text(tr3[3].querySelector('[data-col="cap"]')) === "7,230 元" && text(tr3[6].querySelector('[data-col="cap"]')) === "10,854 元" && !!d.querySelector('#calc [data-svc="home"].is-blocked'));

  // 不知道身分：用一般戶，並標身分以照管中心認定為準
  const u = L2();
  ok("經濟身分預設「不知道」；不知道時用一般戶計算（3 級日照 134 元），並標「身分以照管中心認定為準」", u.$("calc-ident").value === "unknown" && (calc(u, { level: 3 }), rowText(u, "day").includes("134 元")) && text(u.$("calc-basis")).includes("以一般戶計算") && text(u.$("calc-basis")).includes("身分以照管中心認定為準"), text(u.$("calc-basis")));
  calc(u, { level: 3, ident: "class3" });
  ok("選一般戶後數字相同，那句「身分以照管中心認定為準」不再出現", rowText(u, "day").includes("134 元") && !text(u.$("calc-basis")).includes("身分以照管中心認定為準"));

  // 預設帶入表單答案
  const h = L2(), n = L2(); setSel(h, "l2-day", "helper"); setSel(n, "l2-day", "none");
  ok("有沒有聘外籍看護預設帶入第二層「白天家裡有誰」：選「有外籍看護」→「有」，選「沒有人」→「沒有」", h.$("calc-foreign").value === "yes" && n.$("calc-foreign").value === "no" && /不能使用/.test(text(h.$("calc"))));
  setSel(h, "calc-foreign", "no");
  ok("使用者在試算裡改選後，以試算的選擇為準", h.$("calc-foreign").value === "no" && !h.d.querySelector('#calc [data-svc="home"].is-blocked'));

  // 不算天數、不出現換算字樣
  const words = [];
  for (const st of [{ level: "" }, { level: 3 }, { level: 8, ident: "class1" }, { level: 5, foreign: true }, { level: "", foreign: true }]) { calc(b, { ident: "class3", foreign: false, ...st }); words.push(text(b.$("calc"))); }
  ok("試算區（5 種狀態）沒有「天」「可以去」「大約」字樣，沒有天數換算", words.every((w) => !/天|可以去|大約|約可/.test(w)), words.map((w) => (w.match(/天|可以去|大約|約可/) || [""])[0]).join());
  ok("金額沒有小數點（自付捨去到整數）", words.every((w) => !/\d\.\d/.test(w)));
}

// ===== 5b. 身分名稱照辦法第 14 條：畫面任何地方不再出現舊寫法 =====
{
  const OLD = /中低收入戶等?\s*(5|9|10)\s*%|低收入戶等/;
  const pages = [];
  for (const city of ["taipei", "newtaipei"]) {
    const b = L2(city);

    pages.push([city, b.pageText()]);
    for (const ident of ["class1", "class2", "class3", "unknown"]) { calc(b, { level: 3, ident }); pages.push([city + ident, b.pageText()]); }
  }
  const bad = pages.filter(([, t]) => OLD.test(t)).map(([k]) => k);
  ok("畫面任何地方（兩市、四種身分、包含收起的說明）都沒有「中低收入戶 5%」「中低收入戶 10%」「中低收入戶 9%」「低收入戶等」", bad.length === 0 && pages.length === 10, bad.join());
  const t0 = pages[0][1];
  ok("改成法規的說法：「領中低收入老人生活津貼或身障生活補助的人 5%」「低收入戶、中低收入戶不用付」（照顧及專業服務），輔具 10%、臺北交通 10%", t0.includes("領中低收入老人生活津貼或身障生活補助的人 5%") && t0.includes("低收入戶、中低收入戶不用付") && t0.includes("身障生活補助的人 10%"));
  ok("新北交通：寫「領中低收入老人生活津貼或身障生活補助的人 9%」；補助比例寫第三類（一般戶）73%、第二類 91%、第一類（低收入戶、中低收入戶）100%", pages[5][1].includes("身障生活補助的人 9%") && pages[5][1].includes("第三類）73%、第二類 91%、第一類（低收入戶、中低收入戶）100%"));
}

// ===== 6. 數字集中在一個資料物件 =====
{
  const b = L2();
  const R = b.w.eval("LTC_RATES");
  ok("所有金額與比例集中在 LTC_RATES，註明出處「長照服務細項草稿表 2-x；之後改讀 data/collection/tables/」", /出處：長照服務細項草稿表 2-x；之後改讀 data\/collection\/tables\//.test(html) && R.source.includes("長照服務細項草稿表 2-x") && R.source.includes("data/collection/tables/"));
  ok("LTC_RATES 的每月額度（表 2-1）、自付比例 16／5／0、外看 30% 與草稿相同", LEVELS.every((n) => R.quota[n] === DRAFT.quota[n]) && R.copayPct.class3 === 16 && R.copayPct.class2 === 5 && R.copayPct.class1 === 0 && R.foreignQuotaPct === 30);
  ok("LTC_RATES 的日照、家托全日單價（表 2-4）與草稿相同", JSON.stringify(R.dayFull) === JSON.stringify({ 2: 675, 3: 840, 4: 920, 5: 1045, 6: 1130, 7: 1210, 8: 1285 }) && JSON.stringify(R.familyFull) === JSON.stringify({ 2: 625, 3: 760, 4: 785, 5: 880, 6: 960, 7: 980, 8: 1040 }));
  ok("LTC_RATES 的居家常用項目（表 2-5）：BA01 260、BA05 310、BA07 325、BA14 685", JSON.stringify(R.home.map((x) => [x[0], x[2]])) === JSON.stringify([["BA01", 260], ["BA05", 310], ["BA07", 325], ["BA14", 685]]));
  const copay = b.w.eval("copay");
  ok("自付金額小數點後無條件捨去：1045×16%＝167.2→167；675×16%＝108；260×16%＝41.6→41；685×16%＝109.6→109", copay(1045, "class3") === 167 && copay(675, "class3") === 108 && copay(260, "class3") === 41 && copay(685, "class3") === 109 && copay(840, "class2") === 42);
  ok("逐項介紹文字裡日照、家托的自付與 LTC_RATES 算出來的一致（7 個等級）", (() => { const t = (id) => text(b.d.querySelector(`#ltc-rows [data-id="${id}"] details`)); return LEVELS.every((n) => t("day_care").includes(`${n} 級 ${copay(R.dayFull[n], "class3")} 元`) && t("family_care").includes(`${n} 級 ${copay(R.familyFull[n], "class3")} 元`)); })());
  ok("沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}
finish();
