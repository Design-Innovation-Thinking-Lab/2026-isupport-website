// 2026-11-08 研究者「照建議」採用的 11 項 UX 修改（3 項研究者自己發現＋Codex 用 Playwright 實測的 8 項，報告在 _codex-ux-review-1108/report.md）：
//  1 長照細項分三層（區塊開頭／第一層／第二層四行短答／第三層看細節）  2 拿掉待辦比較，加「白天照顧怎麼選」三欄表
//  3 表單的「目前有 N 項服務可能適合」移進卡片底部、下一題按鈕左側
//  4 辦理步驟：65 歲以上或生活需要協助時，申請長照放第 1 步，確診改「可以同時進行」  5 不能申請的卡片不給「加入待辦」
//  6 有外籍看護也能用的長照服務，第一層顯示綠色提示  7 跳過的題目在摘要顯示「未回答」＋「補答」
//  8 手機結果頁最上面先放主要行動  9 傳給家人：系統分享／複製內容給家人  10 表單不顯示「第 n 題／共 m 題」
//  11 辦理步驟的網址改成按鈕或連結文字，電話改成可點擊
// 草稿的數字在這裡獨立寫一份（不從 index.html 取）。HTML_FILE=<副本> 可以換成故意弄壞的版本。
import { boot, fill, ok, finish, html, T, LTC_APPLY } from "./lib.mjs";

const NT_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
const text = (el) => (el ? el.textContent : "");
const FOLLOWING = 4; // Node.DOCUMENT_POSITION_FOLLOWING
const before = (a, b) => !!a && !!b && (a.compareDocumentPosition(b) & FOLLOWING) !== 0;
const floor16 = (p) => Math.floor((p * 16) / 100);
/* 草稿表 2-4、2-5 的單價（含自付）；一般戶 16%，小數點後捨去 */
const DAY_PRICE = [675, 840, 920, 1045, 1130, 1210, 1285], FAMILY_PRICE = [625, 760, 785, 880, 960, 980, 1040], HOME_PRICE = [260, 310, 325, 685];
const rng = (arr) => { const p = arr.map(floor16); return `${Math.min(...p)}～${Math.max(...p)} 元`; };
const PAY_DAY = rng(DAY_PRICE), PAY_FAMILY = rng(FAMILY_PRICE), PAY_HOME = rng(HOME_PRICE);
const ALL_ROWS = ["home_care", "day_care", "family_care", "respite", "aids_ltc", "transport", "small_multi", "professional"];
const rowOf = (b, id) => b.d.querySelector(`#ltc-rows [data-id="${id}"], #ltc-rows [data-ltc-info="${id}"]`);
const keys = (b) => b.steps().map((s) => s.key).join(",");
const hrefs = (el) => [...el.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"));

// ===== 1. 長照細項分三層 =====
{
  const b = boot(); b.browse(); const { d, $ } = b;
  const COMMON_CAN = b.w.eval("COMMON_CAN"), SHORT = b.w.eval("COMMON_CAN_SHORT");
  const intro = $("ltc-intro");
  ok("1-1 申請長照區塊開頭有共用的申請條件（濃縮一句），在逐項列之前", !!intro && text(intro.querySelector('[data-intro="can"]')).includes(SHORT) && before(intro, $("ltc-rows")) && SHORT.length < COMMON_CAN.length);
  ok("1-2 區塊開頭有三步流程「申請 → 照管專員到家評估 → 跟個管師選服務」", [...intro.querySelectorAll('[data-intro="flow"] li')].map((x) => x.textContent).join("|") === "申請|照管專員到家評估|跟個管師選服務");
  const pct = text(intro.querySelector('[data-intro="pct"]'));
  ok("1-3 區塊開頭有三種身分的自付比例（一般戶 16%、領津貼或身障生活補助 5%、低收入戶與中低收入戶 0%），並連到試算", pct.includes("一般戶 16%") && pct.includes("身障生活補助的人 5%") && pct.includes("低收入戶、中低收入戶 0%") && !!intro.querySelector('[data-act="calc-go"]'), pct);
  ok("1-4 共用條件全文只出現一次（區塊開頭）：濃縮句在整個長照區塊只有 1 次，COMMON_CAN 全文不在任何一項的第二層", text($("ltc-bundle")).split(SHORT).length === 2 && [...d.querySelectorAll("#ltc-rows .brief")].every((x) => !x.textContent.includes(COMMON_CAN) && !x.textContent.includes(SHORT)));
  const rows = ALL_ROWS.map((id) => rowOf(b, id));
  ok("1-5 長照卡逐項列 8 項：居家、日照、家托、喘息、輔具、交通、小規模多機能、專業服務", rows.every(Boolean) && d.querySelectorAll("#ltc-rows > *").length === 8);
  // 第一層：不用點就看得到（不在 details 裡）：名稱、一句話、一般戶自付
  const L1 = rows.map((r) => ({ name: r.querySelector("h3"), what: r.querySelector(".card-what"), pay: r.querySelector(".ltc-pay") }));
  ok("1-6 每一項第一層（不用點）有名稱、一句能幫你做什麼、一般戶自付", L1.every((x) => x.name && x.what && x.pay && !x.name.closest("details") && !x.what.closest("details") && !x.pay.closest("details") && x.what.textContent.length > 5 && x.pay.textContent.startsWith("一般戶自付")));
  const payOf = (id) => text(rowOf(b, id).querySelector(".ltc-pay b"));
  ok(`1-7 第一層自付範圍照草稿：日照一天約 ${PAY_DAY}、居家一次約 ${PAY_HOME}、家托一天約 ${PAY_FAMILY}`, payOf("day_care") === "一天約 " + PAY_DAY && payOf("home_care") === "一次約 " + PAY_HOME && payOf("family_care") === "一天約 " + PAY_FAMILY, [payOf("day_care"), payOf("home_care"), payOf("family_care")].join(" / "));
  ok("1-8 其他服務第一層也有自付數字（喘息 200 元、輔具 30%、專業服務 320～1,440 元、交通 30%、小規模多機能 320 元）", payOf("respite").includes("200 元") && payOf("aids_ltc").includes("30%") && payOf("professional").includes("320～1,440 元") && payOf("transport").includes("30%") && payOf("small_multi").includes("320 元"));
  // 第二層：點開是四行短答
  const outer = rows.map((r) => r.querySelector("details.fold[data-okey^='ltc-']:not([data-okey^='ltc-more-'])"));
  ok("1-9 第二層：每項一個「看資格、申請方式與費用」，預設收合", outer.every((o) => o && !o.open && text(o.querySelector(":scope > summary")) === "看資格、申請方式與費用"));
  const briefs = outer.map((o) => [...o.querySelectorAll(":scope > .fold-body > .brief > .brief-row")]);
  ok("1-10 第二層每項是四行短答：我能不能申請／怎麼申請／要不要錢／具體多少錢", briefs.every((r) => r.map((x) => x.dataset.b).join() === "can,how,cost,price" && r.map((x) => text(x.querySelector("dt"))).join("|") === "我能不能申請|怎麼申請|要不要錢|具體多少錢"));
  const lens = briefs.flat().map((r) => text(r.querySelector("dd")).length);
  ok("1-11 第二層每一行都不超過 30 字，也不是空的（臺北市）", lens.length === 32 && lens.every((n) => n > 0 && n <= 30), "最長 " + Math.max(...lens));
  // 新北：有分臺北、新北寫法的欄位（家托怎麼申請、輔具能不能申請、交通）也要 ≤30 字
  const nt = fill(boot(), { city: "newtaipei", topics: ["白天有人照顧", "讓自己喘口氣", "出門就醫", "輔具與居家改善", "其他"] });
  const ntLens = [...nt.d.querySelectorAll("#ltc-rows .brief-row dd")].map((x) => x.textContent);
  ok("1-12 新北市的第二層每一行也不超過 30 字，且交通接送寫新北的數字（27%、1,840 元）", ntLens.length === 32 && ntLens.every((t) => t.length > 0 && t.length <= 30) && text(rowOf(nt, "transport").querySelector('.brief-row[data-b="cost"] dd')).includes("27%") && text(rowOf(nt, "transport").querySelector('.brief-row[data-b="price"] dd')).includes("1,840 元"), String(Math.max(...ntLens.map((t) => t.length))));
  // 第三層：看細節，保留完整文字
  const more = outer.map((o) => o.querySelector(":scope > .fold-body > details.fold--more"));
  ok("1-13 第三層「看細節」巢狀在第二層裡，預設收合", more.every((m, i) => m && !m.open && text(m.querySelector(":scope > summary")) === "看細節" && outer[i].contains(m)));
  ok("1-14 第三層保留現有完整文字：可以申請的條件（含共用條件全文）、四件事、資料來源", more.every((m) => { const f = m.querySelector(".facts"); const k = [...f.children].map((x) => x.dataset.k); return k.slice(0, 4).join() === "can,how,cost,price" && k.includes("src"); }) && more.slice(0, 5).every((m) => m.textContent.includes(COMMON_CAN)));
  ok("1-15 到宅沐浴車在居家服務的第三層（不在第二層）", text(more[0]).includes("到宅沐浴車") && !text(outer[0].querySelector(".brief")).includes("到宅沐浴車"));
  ok("1-16 第三層比第二層詳細（每一項第三層的文字都比第二層長）", more.every((m, i) => m.textContent.length > briefs[i].map((r) => r.textContent).join("").length));
  // 算我家要付多少
  const scrolled = [];
  const c = boot({ pre: (w) => { w.Element.prototype.scrollIntoView = function () { scrolled.push(this.id); }; } }); c.browse();
  const btnOf = (id) => rowOf(c, id).querySelector('[data-act="calc-go"]');
  ok("1-17 試算裡有的三項（居家、日照、家托）第二層附「算我家要付多少」，其他項沒有", ["home_care", "day_care", "family_care"].every((id) => text(btnOf(id)) === "算我家要付多少") && ["respite", "aids_ltc", "transport", "small_multi", "professional"].every((id) => !btnOf(id)));
  btnOf("day_care").click();
  const cs = c.state().calc;
  ok("1-18 按日照的「算我家要付多少」：試算帶入日間照顧（標色那一項）並捲到試算", cs.focus === "day" && c.$("calc").dataset.focus === "day" && text(c.$("calc-focus")).includes("日間照顧") && scrolled.includes("calc") && !!c.$("calc").querySelector('[data-col="day"]') && /\.calc\[data-focus="day"\]/.test(html));
  btnOf("home_care").click();
  ok("1-19 改按居家服務：帶入換成居家服務", c.state().calc.focus === "home" && c.$("calc").dataset.focus === "home" && text(c.$("calc-focus")).includes("居家服務"));
  c.d.querySelector('#ltc-intro [data-act="calc-go"]').click();
  ok("1-20 區塊開頭的「算我家要付多少」：捲到試算，不指定某一項", c.state().calc.focus === "" && !c.$("calc").dataset.focus && scrolled.length >= 3);
}

// ===== 2. 拿掉待辦的比較；三欄表 =====
{
  const b = boot(); b.browse(); const { d, $ } = b;
  b.toggle("special_allowance"); b.toggleLtc();
  const todo = text($("mylist"));
  ok("2-1 待辦沒有「加入比較」勾選、比較按鈕與提示、比較表", !d.querySelector('[data-act="do-cmp"], input[data-chg="cmp"], .cmp-check, #cmp-table') && !/比較/.test(todo) && todo.includes("申請長照"));
  const w = b.w;
  ok("2-2 程式裡沒有 cmpHtml、state.cmp、state.showCmp、do-cmp 的殘留", w.eval("typeof cmpHtml") === "undefined" && w.eval("'cmp' in state") === false && w.eval("'showCmp' in state") === false && !/cmpHtml|showCmp|do-cmp|data-chg="cmp"|state\.cmp/.test(html));
  ok("2-3 .compare-table 的樣式保留，補助試算表還在用", /\.compare-table \{/.test(html) && !!d.querySelector("#calc table.compare-table"));
  const t = $("choose3");
  ok("2-4 申請長照區塊有「白天照顧怎麼選」三欄表：居家服務／日間照顧／家庭托顧", !!t && text(t.querySelector("caption")) === "白天照顧怎麼選" && [...t.querySelectorAll("thead th")].map((x) => x.textContent).join("|") === "|居家服務|日間照顧|家庭托顧");
  ok("2-5 三欄表三列：在哪裡、適合誰、一般戶自付約多少", [...t.querySelectorAll("tbody th")].map((x) => x.textContent).join("|") === "在哪裡|適合誰|一般戶自付約多少");
  const cell = (row, id) => text(t.querySelector(`tr[data-row="${row}"] td[data-id="${id}"]`));
  ok(`2-6 三欄表自付數字等於 LTC_RATES 算出的值（居家一次 ${PAY_HOME}、日照一天 ${PAY_DAY}、家托一天 ${PAY_FAMILY}）`, cell("pay", "home_care") === "一次約 " + PAY_HOME && cell("pay", "day_care") === "一天約 " + PAY_DAY && cell("pay", "family_care") === "一天約 " + PAY_FAMILY, [cell("pay", "home_care"), cell("pay", "day_care"), cell("pay", "family_care")].join(" / "));
  // 同一份數字從 LTC_RATES 現算，不能手寫
  const R = w.eval("LTC_RATES"), cp = w.eval("copay");
  const fromRates = (obj) => { const v = Object.values(obj).map((p) => cp(p, "class3")); return `${Math.min(...v)}～${Math.max(...v)} 元`; };
  const homeV = R.home.map((r) => cp(r[2], "class3"));
  ok("2-7 三欄表數字與 LTC_RATES 現算的值相同（改 LTC_RATES 表格跟著變）", cell("pay", "day_care") === "一天約 " + fromRates(R.dayFull) && cell("pay", "family_care") === "一天約 " + fromRates(R.familyFull) && cell("pay", "home_care") === `一次約 ${Math.min(...homeV)}～${Math.max(...homeV)} 元`);
  ok("2-8 三欄表「在哪裡」「適合誰」每格都有白話內容", ["where", "who"].every((r) => ["home_care", "day_care", "family_care"].every((id) => cell(r, id).length > 4)));
  const only = fill(boot(), { topics: ["出門就醫"] });
  ok("2-9 只看出門就醫時沒有三欄表（三項白天照顧不全在）", !only.$("choose3"));
}

// ===== 3. 表單的「目前有 N 項服務可能適合」移進卡片 =====
{
  const b = boot(); b.start(); const { d, $ } = b;
  const fc = $("fcount");
  ok("3-1 #fcount 在 #form-card 裡，保留 role=status、aria-live=polite，數字在 #form-n", $("form-card").contains(fc) && fc.getAttribute("role") === "status" && fc.getAttribute("aria-live") === "polite" && !!fc.querySelector("#form-n") && /^目前有 \d+ 項服務可能適合$/.test(fc.textContent));
  const next = d.querySelector('#form-card [data-act="fnext"]');
  ok("3-2 #fcount 在「下一題」按鈕之前（左側），兩者在同一列", before(fc, next) && fc.parentElement === next.parentElement && fc.parentElement.classList.contains("fcta-row"));
  ok("3-3 #fcount 不在卡片外面（#form-view 裡 #form-card 之後沒有另一份）", d.querySelectorAll("#fcount").length === 1 && d.querySelectorAll("#form-view > #fcount").length === 0);
  b.opt("topic", "預防走失");
  ok("3-4 換題或選答案後重畫，#fcount 仍是同一個元素（螢幕閱讀器讀得到數字變化），數字跟著變", $("fcount") === fc && fc.isConnected && b.formN() === 3, String(b.formN()));
  b.act("fnext");
  ok("3-5 下一題之後 #fcount 還在卡片裡、在新題的「下一題」按鈕左側", $("form-card").contains($("fcount")) && before($("fcount"), d.querySelector('#form-card [data-act="fnext"]')) && b.formN() === 3);
  b.act("fresult");
  ok("3-6 看結果時列表的數字與表單最後顯示的相同，沒有執行錯誤", b.n() === 3 && b.errors.length === 0, b.errors.join("/"));
}

// ===== 4. 辦理步驟：65 歲以上或生活需要協助，申請長照放第 1 步 =====
{
  const plan = (a, ids = ["home_care", "day_care"], topics = ["白天有人照顧"]) => { const b = boot(); fill(b, { topics, ltc: "none", day: "none", dx: "suspect", ...a }); ids.forEach((id) => b.toggle(id)); return b; };
  const A = plan({ life: "most", elder: ["age65"] });
  ok("4-1 長輩 65 歲以上、日常生活大部分需要：申請長照在第 1 步，確診在第 2 步", keys(A) === "ltc,dx" && A.steps()[0].title.startsWith("提出一次長照申請"), keys(A));
  ok("4-2 確診那步標「可以同時進行」，並寫「已滿 65 歲且生活需要協助，可以先申請長照，不用等失智確診」", A.steps()[1].title === "確認是否失智（可以同時進行）" && A.steps()[1].text.includes("已滿 65 歲且生活需要協助，可以先申請長照，不用等失智確診"));
  ok("4-3 傳給家人的文字順序相同（第 1 步申請長照、第 2 步確認是否失智）", (() => { const t = A.share(); return t.indexOf("第 1 步　提出一次長照申請") >= 0 && t.indexOf("第 2 步　確認是否失智（可以同時進行）") > t.indexOf("第 1 步"); })());
  const B = plan({ life: "some" });
  ok("4-4 日常生活「有些需要」（沒答長輩身分）：申請長照在第 1 步", keys(B) === "ltc,dx" && B.steps()[1].text.includes("可以先申請長照，不用等失智確診"), keys(B));
  const C = plan({ life: "rarely", elder: ["age65"] });
  ok("4-5 只有 65 歲以上（生活幾乎不用幫忙）：申請長照也在第 1 步，提醒不寫「生活需要協助」", keys(C) === "ltc,dx" && C.steps()[1].text.includes("已滿 65 歲，可以先申請長照，不用等失智確診") && !C.steps()[1].text.includes("生活需要協助"), keys(C));
  ok("4-6 其他情況維持確診在前：生活幾乎不用幫忙又只有身障證明", keys(plan({ life: "rarely", elder: ["cert"] })) === "dx,ltc");
  ok("4-7 其他情況維持確診在前：沒答日常生活也沒答長輩身分、日常生活不確定", keys(plan({})) === "dx,ltc" && keys(plan({ life: "unsure" })) === "dx,ltc");
  ok("4-8 長輩身分答「都不是」時，即使生活需要協助也維持確診在前", keys(plan({ life: "most", elder: ["none"] })) === "dx,ltc");
  const H = plan({ life: "most", ltc: "have" });
  ok("4-9 已經有照管專員評估過（只剩聯絡個管師）維持確診在前", keys(H) === "dx,ltc" && H.steps()[0].title === "先確認是否失智");
  ok("4-10 待辦裡沒有長照服務時，確診仍在第 1 步，且沒有「可以同時進行」", (() => { const x = plan({ life: "most", elder: ["age65"] }, ["gps"], ["白天有人照顧", "預防走失"]); return keys(x) !== "ltc,dx" && x.steps()[0].key === "dx" && x.steps()[0].title === "先確認是否失智"; })());
  ok("4-11 已確診失智：沒有確診那一步", keys(plan({ dx: "confirmed", life: "most" })) === "ltc");
}

// ===== 5. 不能申請的卡片不給「加入待辦」 =====
{
  const b = fill(boot(), { topics: ["經濟補助"], aid: "yes", day: "helper" });
  const c = b.card("special_allowance");
  ok("5-1 有外籍看護時，特別照顧津貼卡沒有「加入待辦」按鈕，改顯示「目前不符合」", !!c && !c.querySelector('[data-act="toggle"]') && !c.textContent.includes("加入待辦") && text(c.querySelector(".not-eligible")) === "目前不符合" && !!c.querySelector(".blocked"));
  const f = fill(boot(), { topics: ["經濟補助"], aid: "yes", day: "family" });
  ok("5-2 對照：有家人在家時，同一張卡有「加入待辦」，沒有「目前不符合」", !!f.card("special_allowance").querySelector('[data-act="toggle"]') && !f.card("special_allowance").querySelector(".not-eligible"));
  const h = fill(boot(), { topics: ["白天有人照顧", "經濟補助"], day: "helper" });
  ok("5-3 有外籍看護時，長照卡裡的居家服務標「目前不符合」，日照與家托沒有", !!h.card("home_care").querySelector(".not-eligible") && !h.card("day_care").querySelector(".not-eligible") && !h.card("family_care").querySelector(".not-eligible"));
  h.toggleLtc();
  ok("5-4 加入「申請長照」時，不能用的居家服務不進待辦，辦理步驟的標題也沒有居家服務", !h.listIds().includes("home_care") && h.listIds().includes("day_care") && h.steps()[0].title === "提出一次長照申請：日間照顧、家庭托顧", h.listIds().join());
}

// ===== 6. 有外籍看護也能用的長照服務，第一層綠色提示 =====
{
  const b = fill(boot(), { topics: ["白天有人照顧", "讓自己喘口氣", "輔具與居家改善", "其他"], day: "helper" });
  const hint = (id) => rowOf(b, id).querySelector(".ok-hint");
  ok("6-1 喘息服務第一層有綠色提示「有外籍看護也可以用：外看休假或請假期間」，不在摺疊裡", text(hint("respite")) === "有外籍看護也可以用：外看休假或請假期間" && !hint("respite").closest("details"));
  ok("6-2 日照、家托、輔具、專業服務也有綠色提示", ["day_care", "family_care", "aids_ltc", "professional"].every((id) => !!hint(id) && text(hint(id)).startsWith("有外籍看護也可以用") && !hint(id).closest("details")));
  ok("6-3 日照、家托的提示寫「每月額度是一般的 30%」", text(hint("day_care")).includes("30%") && text(hint("family_care")).includes("30%"));
  const home = rowOf(b, "home_care");
  ok("6-4 綠色提示和居家服務橘色「不能用」在同一層（都在卡片第一層，不在摺疊裡）", !!home.querySelector(".blocked") && !home.querySelector(".blocked").closest("details") && hint("respite").parentElement.className.includes("card") && home.querySelector(".blocked").parentElement.className.includes("card") && !home.querySelector(".ok-hint"));
  ok("6-5 綠色提示用綠色樣式（和橘色不能用不同）", /\.ok-hint \{[^}]*var\(--color-success-light\)/.test(html) && /\.blocked \{[^}]*var\(--color-warn-bg\)/.test(html));
  const n = fill(boot(), { topics: ["白天有人照顧", "讓自己喘口氣", "其他"], day: "family" });
  ok("6-6 沒有外籍看護時不出現綠色提示", n.d.querySelectorAll(".ok-hint").length === 0);
}

// ===== 7. 跳過的題目：摘要顯示「未回答」，補答可回到那一題 =====
{
  const b = fill(boot(), { topics: ["白天有人照顧"], ltc: "none", day: "none" });
  ok("7-1 跳過日常生活題：摘要顯示「日常生活：未回答」", b.skippedItems().includes("日常生活：未回答"), b.skippedItems().join("、"));
  ok("7-2 跳過的題目另有「補答」按鈕，並說明補答後可調整推薦順序", !!b.d.querySelector('#summary [data-q="life"] button[data-act="edit"]') && text(b.d.querySelector('#summary [data-q="life"] button')) === "補答" && b.$("summary").textContent.includes("補答後可調整推薦順序"));
  ok("7-3 有答案的項目照舊顯示，不受影響", b.sumItems().join("・") === "臺北市・白天有人照顧・還沒有照管專員評估・沒有人在家", b.sumItems().join("・"));
  b.d.querySelector('#summary [data-q="life"] button').click();
  ok("7-4 按「補答」回到日常生活那一題（表單，不是從第一題）", b.view() === "form-view" && b.state().step === "life" && b.title() === T.life);
  b.opt("life", "most"); b.editDone();
  ok("7-5 補答後回到結果：日常生活顯示答案，不再是「未回答」，結果跟著依答案排序", b.view() === "list-view" && !b.skippedItems().includes("日常生活：未回答") && b.sumItems().includes("日常生活大部分需要人幫忙") && !b.$("summary").textContent.includes("補答後可調整推薦順序"));
  ok("7-6 其他跳過的題目（確診狀況）仍顯示「未回答」", b.skippedItems().join("、") === "確診狀況：未回答");
  ok("7-7 全部都跳過、沒有任何答案時，不顯示摘要", (() => { const x = fill(boot(), {}); return x.$("summary").hidden === true; })());
  ok("7-8 沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}

// ===== 8. 手機結果頁：主要行動在回答摘要與篩選之前 =====
{
  const b = fill(boot(), { topics: ["白天有人照顧"], ltc: "none", day: "none" }); const { d, $ } = b;
  const q = $("quick-act");
  ok("8-1 結果頁有主要行動區，含縣市選單、「線上申請長照」（連到臺北申請網址）、「撥打 1966」（tel:1966）", !q.hidden && !!q.querySelector("select#quick-city") && q.querySelector('a[data-quick="apply"]').getAttribute("href") === LTC_APPLY && text(q.querySelector('a[data-quick="apply"]')) === "線上申請長照" && q.querySelector('a[data-quick="tel"]').getAttribute("href") === "tel:1966" && text(q.querySelector('a[data-quick="tel"]')) === "撥打 1966");
  ok("8-2 DOM 順序：主要行動在回答摘要之前", before(q, $("summary")) && !$("summary").hidden);
  ok("8-3 DOM 順序：主要行動也在篩選條件與服務列表之前", before(q, $("filter-box")) && before(q, $("results")));
  ok("8-4 只有手機（760px 以下）顯示這一列，筆電版收起來", /\.quick \{[^}]*display: none/.test(html) && /@media \(max-width: 760px\) \{[\s\S]*?\.quick:not\(\[hidden\]\) \{ display: grid/.test(html));
  const sel = $("quick-city"); sel.value = "newtaipei"; sel.dispatchEvent(new b.w.Event("change", { bubbles: true }));
  ok("8-5 在主要行動區換縣市：申請連結換成新北，電話仍是 1966", b.state().city === "newtaipei" && $("quick-act").querySelector('a[data-quick="apply"]').getAttribute("href") === NT_APPLY && $("quick-act").querySelector('a[data-quick="tel"]').getAttribute("href") === "tel:1966");
  const have = fill(boot(), { topics: ["白天有人照顧"], ltc: "have", day: "none" });
  ok("8-6 已經有照管專員評估過：不放「線上申請長照」，仍有撥打 1966", !have.$("quick-act").querySelector('[data-quick="apply"]') && !!have.$("quick-act").querySelector('[data-quick="tel"]'));
  const none = fill(boot(), { topics: ["預防走失"] });
  ok("8-7 沒有長照服務可列時（只看預防走失）不顯示主要行動區", none.$("quick-act").hidden === true);
}

// ===== 9. 傳給家人：系統分享／複製內容給家人 =====
{
  const calls = [];
  const sh = boot({ pre: (w) => { Object.defineProperty(w.navigator, "share", { configurable: true, value: (data) => { calls.push(data); return Promise.resolve(); } }); } });
  fill(sh, { topics: ["白天有人照顧"], ltc: "none", day: "none" }); sh.toggle("home_care");
  ok("9-1 瀏覽器有 navigator.share：按鈕叫「傳給家人」", sh.shareBtn().textContent === "傳給家人");
  sh.shareBtn().click();
  ok("9-2 按下去呼叫系統分享面板，內容是整份辦理步驟，並沒有改成複製提示", calls.length === 1 && calls[0].text === sh.$("share-text").value && calls[0].text.startsWith("我整理了臺北市的") && !sh.$("share-hint") && !/已複製/.test(sh.$("toast").textContent));
  const ab = boot({ pre: (w) => { Object.defineProperty(w.navigator, "share", { configurable: true, value: () => Promise.reject(Object.assign(new Error("cancel"), { name: "AbortError" })) }); } });
  fill(ab, { topics: ["白天有人照顧"], ltc: "none", day: "none" }); ab.toggle("home_care"); ab.shareBtn().click();
  await new Promise((r) => setTimeout(r, 10));
  ok("9-3 使用者關掉分享面板（AbortError）不算失敗：不會改成複製", !ab.$("share-hint") && !/已複製/.test(ab.$("toast").textContent));
  const bad = boot({ pre: (w) => { Object.defineProperty(w.navigator, "share", { configurable: true, value: () => Promise.reject(Object.assign(new Error("denied"), { name: "NotAllowedError" })) }); } });
  fill(bad, { topics: ["白天有人照顧"], ltc: "none", day: "none" }); bad.toggle("home_care"); bad.shareBtn().click();
  await new Promise((r) => setTimeout(r, 10));
  ok("9-4 系統分享失敗（不是使用者取消）：退回複製，並顯示提示", !!bad.$("share-hint") && text(bad.$("share-hint")) === "打開 LINE，長按輸入框後貼上");
  const cp = fill(boot(), { topics: ["白天有人照顧"], ltc: "none", day: "none" }); cp.toggle("home_care");
  ok("9-5 沒有 navigator.share：按鈕叫「複製內容給家人」（不叫傳給家人）", cp.shareBtn().textContent === "複製內容給家人" && !text(cp.$("mylist")).includes("傳給家人"));
  cp.shareBtn().click();
  ok("9-6 複製後顯示提示「打開 LINE，長按輸入框後貼上」（文字框旁與提示訊息）", text(cp.$("share-hint")) === "打開 LINE，長按輸入框後貼上" && cp.$("toast").textContent.includes("打開 LINE，長按輸入框後貼上") && cp.$("share-text").value.startsWith("我整理了"));
  cp.toggle("day_care"); cp.toggleLtc();
  ok("9-7 改了待辦後文字框收起、提示一起收起", !cp.$("share-text") && !cp.$("share-hint"));
}

// ===== 10. 表單不顯示「第 n 題／共 m 題」 =====
{
  const b = boot(); b.start(); const { d, $ } = b;
  const seen = [];
  const snap = () => { const card = $("form-card"); const t = card.textContent; const s = $("fsteps"); seen.push({ t, pill: $("fprog").textContent, now: s.getAttribute("aria-valuenow"), max: s.getAttribute("aria-valuemax"), segs: card.querySelectorAll("#fsteps .fseg").length, label: s.getAttribute("aria-label"), role: s.getAttribute("role") }); };
  snap(); b.opt("topic", "白天有人照顧"); snap(); b.act("fnext"); snap(); b.act("fskip"); snap(); b.act("fskip"); snap();
  ok("10-1 表單任何一題都沒有「n/m」「第 n 題」「共 m 題」的數字", seen.every((x) => !/\d\s*\/\s*\d|第\s*\d+\s*題|共\s*\d+\s*題/.test(x.t)));
  ok("10-2 表單說明寫「約 5～8 題」，題數增減時這句不變", seen.every((x) => x.pill === "約 5～8 題"));
  ok("10-3 進度條保留 aria（role=progressbar、aria-label=回答進度、aria-valuenow／valuemax），格數等於題數", seen.every((x) => x.role === "progressbar" && x.label === "回答進度" && Number(x.max) === x.segs && Number(x.now) >= 1 && Number(x.now) <= Number(x.max)));
  ok("10-4 選了「白天有人照顧」題數變多（5→6）時，只有進度條多一格，沒有數字", seen[0].max === "5" && seen[1].max === "6" && seen[1].segs === 6);
}

// ===== 11. 辦理步驟：網址改成按鈕或連結文字，電話可點擊 =====
{
  const b = fill(boot(), { topics: ["白天有人照顧", "經濟補助"], ltc: "none", day: "none", aid: "yes" });
  ["home_care", "special_allowance", "dementia_dx", "foreign_carer"].forEach((id) => b.toggle(id));
  const plan = b.$("plan"), pt = plan.textContent;
  ok("11-1 辦理步驟的文字裡沒有裸網址（沒有 http://、https://、www.）", !/https?:\/\/|www\./.test(pt), (pt.match(/https?:\/\/\S+|www\.\S+/) || [""])[0]);
  ok("11-2 線上申請改成按鈕「前往線上申請」，連到臺北長照申請網址", [...plan.querySelectorAll("a.plan-link")].some((a) => a.textContent === "前往線上申請" && a.getAttribute("href") === LTC_APPLY && a.classList.contains("btn")));
  ok("11-3 津貼的線上辦理也是按鈕，不顯示網址", [...plan.querySelectorAll("a.plan-link")].some((a) => a.textContent === "前往線上辦理" && /^https?:\/\//.test(a.getAttribute("href"))));
  ok("11-4 沒有任何連結的文字是網址", [...plan.querySelectorAll("a")].every((a) => !/^https?:|^www\./.test(a.textContent.trim())));
  const tel = [...plan.querySelectorAll('a[href^="tel:"]')];
  ok("11-5 電話是 tel: 連結，文字「撥打 1966」", tel.some((a) => a.getAttribute("href") === "tel:1966" && a.textContent === "撥打 1966") && tel.every((a) => a.textContent.startsWith("撥打 ")));
  ok("11-6 電話連結旁邊保留服務時間等說明", /撥打 1966<\/a>（週一至週五/.test(plan.innerHTML));
  const t = b.share();
  ok("11-7 傳給家人的文字保留網址（家人要點），電話仍是純數字", t.includes(LTC_APPLY) && t.includes("電話：1966") && !t.includes("撥打") && !t.includes("前往線上"));
  const nt = fill(boot(), { city: "newtaipei", topics: ["白天有人照顧"], ltc: "none" }); nt.toggle("home_care");
  ok("11-8 新北市也一樣：按鈕連到新北申請網址、沒有裸網址、1966 可撥打", hrefs(nt.$("plan")).includes(NT_APPLY) && !/https?:\/\//.test(nt.$("plan").textContent) && hrefs(nt.$("plan")).includes("tel:1966"));
}

// ===== 全部 =====
{
  const b = fill(boot(), { topics: ["白天有人照顧"], ltc: "none", day: "none", life: "most", dx: "suspect", elder: ["age65"] });
  b.toggle("home_care"); b.shareBtn().click();
  ok("沒有執行錯誤（走完整條路徑）", b.errors.length === 0, b.errors.join("/"));
}
finish();
