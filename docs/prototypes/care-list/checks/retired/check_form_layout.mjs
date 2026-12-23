// 一題一頁表單的版面（參考 ApplyBoard 的對照表）：每題的段落名稱、N/M 計數、分段進度條、網站圖示＋對話框題目、
// 左欄插畫位置與事實句、方塊選項（打勾、aria）、縣市＋行政區確認框、用途提示列、底部按鈕、第 1 題沒有返回鈕、全頁沒有憑證字樣
import { boot, bootT, ok, finish, html, outsideRoster } from "./lib.mjs";

// 2026-11-08：第 2 題多了日常生活題（只放圖示，沒有事實句）
const SEC = ["照顧需求", "日常生活", "長照評估", "白天照顧", "居住地", "確診狀況", "津貼"];
const KEYS = ["topic", "life", "ltc", "day", "district", "dx", "aid"];
const ILLUS = ["form-q-topic", "form-q-life", "form-q-ltc", "form-q-day", "form-q-residence", "form-q-dx", "form-q-aid"];
const TITLES = ["現在最想解決什麼？", "長輩洗澡、穿衣、上廁所、走路，需要別人幫忙嗎？", "有沒有照管專員到家裡評估過？", "白天家裡有沒有人？", "住在哪個縣市、哪一區？", "長輩有沒有確診失智？", "長輩有沒有領中低收入老人生活津貼？"];
const FACT = [
  "長照服務包含居家服務、日間照顧、家庭托顧、喘息、交通接送與輔具。",
  null, // 日常生活：不放事實句
  "申請長照後，照管專員會到家裡評估，評估後才知道能用哪些服務。",
  "家中有外籍看護時，不能使用居家服務。",
  "雙北的長照申請、電話與日照名單各不相同。",
  null, // 確診狀況：不放事實句
  "中低收入老人特別照顧津貼，資格要領有中低收入老人生活津貼。",
];
const IMPACT = ["決定列出哪些服務", "決定先看申請長照，還是先看長照以外的資源", "決定每項服務的下一步", "決定居家、日照、家托的順序", "決定申請網址、電話與這一區的日照中心", "懷疑失智時，先列確診服務", "判斷特別照顧津貼是否適合"];
const seen = []; // 所有看過的表單文字，最後掃禁用詞
const hasIcon = (el) => !!el && el.querySelectorAll("svg.ic path, svg.ic circle, svg.ic rect, svg.ic line").length > 0 && el.querySelector("svg").getAttribute("viewBox") === "0 0 24 24";

// 1. 走完七題（白天＋經濟補助＝七題），每一題都檢查版面
{
  const b = boot(); const { d, $ } = b;
  b.start();
  b.opt("topic", "白天有人照顧"); b.opt("topic", "經濟補助");
  const answer = [
    () => {},
    () => b.opt("life", "some"),
    () => b.opt("ltc", "none"),
    () => b.opt("day", "none"),
    () => { b.selCity("newtaipei"); b.sel("板橋區"); },
    () => b.opt("dx", "confirmed"), // 懷疑或不確定會多問長輩身分題（2026-11-08 起），見 check_rules_1108.mjs
    () => b.opt("aid", "yes"),
  ];
  const rows = [];
  for (let k = 0; k < 7; k++) {
    const card = $("form-card");
    seen.push(card.textContent);
    const segs = [...card.querySelectorAll("#fsteps .fseg")];
    const back = card.querySelector('[data-act="fprev"]');
    const brand = card.querySelector(".fask .fbrand"), bubble = card.querySelector(".fask .fbubble");
    const illus = card.querySelector(".fleft [data-illus]"), fact = card.querySelector(".fleft .ffact");
    const tip = $("fimpact"), btn = card.querySelector('[data-act="fnext"]');
    const n = k + 1;
    // 2026-11-08：畫面不再顯示「第 n 題／共 m 題」（Codex 審查報告 7）；右上角改寫「約 5～8 題」，題數只留在進度條的 aria 屬性
    ok(`第 ${n} 題：段落名稱是「${SEC[k]}」，右上角寫「約 5～8 題」、不顯示 ${n}/7，進度條 aria 是 ${n}/7`, $("fsection").textContent === SEC[k] && b.prog() === `${n}/7` && $("fprog").textContent === "約 5～8 題" && !$("fprog").hasAttribute("aria-label") && !/\d\s*\/\s*\d|第\s*\d+\s*題|共\s*\d+\s*題/.test(card.textContent), $("fsection").textContent + " " + b.prog());
    ok(`第 ${n} 題：分段進度條 7 格，前 ${n} 格亮起、其餘不亮`, segs.length === 7 && segs.every((s, i) => s.classList.contains("is-on") === (i < n)) && $("fsteps").getAttribute("aria-valuenow") === String(n) && $("fsteps").getAttribute("aria-valuemax") === "7");
    ok(`第 ${n} 題：網站圖示（圓形藍底）旁邊是淺灰圓角對話框，裡面是題目「${TITLES[k]}」`, !!brand && !!bubble && brand.nextElementSibling === bubble && bubble.textContent === TITLES[k] && bubble.id === "fq-title" && /\.fbrand \{[^}]*border-radius: 50%; background: var\(--color-primary\)/.test(html) && /\.fbubble \{[^}]*background: hsl\(220 15% 95%\); border-radius: 1\.1rem/.test(html));
    // 2026-11-07 起白天照顧題（form-q-day）換成研究者選的 unDraw 插畫，其他題仍是 Lucide 大圖示
    const illusOk = ILLUS[k] === "form-q-day" ? !!illus?.querySelector('img.fimg[src$="public/illustrations/form-q-daytime.svg"]') : hasIcon(illus);
    ok(`第 ${n} 題：左欄有插畫位置 data-illus="${ILLUS[k]}"，${ILLUS[k] === "form-q-day" ? "放 form-q-daytime.svg" : "放 Lucide 大圖示"}`, !!illus && illus.getAttribute("data-illus") === ILLUS[k] && illusOk);
    ok(`第 ${n} 題：左欄事實句${FACT[k] ? "「" + FACT[k] + "」" : "沒有（只放圖）"}`, FACT[k] ? !!fact && fact.textContent === FACT[k] : !fact, fact && fact.textContent);
    ok(`第 ${n} 題：淡藍提示列有對話圖示，文字「用途：${IMPACT[k]}」`, $("fimpact").textContent === "用途：" + IMPACT[k] && hasIcon(tip) && tip.querySelector("svg").innerHTML.includes("M7.9 20A9 9 0 1 0 4 16.1L2 22Z"));
    ok(`第 ${n} 題：底部漸層大按鈕有星芒圖示，文字「${k === 6 ? "看結果" : "下一題"}」`, btn.textContent === (k === 6 ? "看結果" : "下一題") && hasIcon(btn) && /\.fbtn \{[^}]*linear-gradient\(135deg, hsl\(208 85% 48%\), hsl\(224 78% 34%\)\)/.test(html));
    ok(`第 ${n} 題：按鈕下方是「跳過這題」「直接看結果」兩個文字按鈕`, [...card.querySelectorAll(".flinks button")].map((x) => x.textContent).join("|") === "跳過這題|直接看結果" && btn.compareDocumentPosition(card.querySelector(".flinks")) & 4);
    ok(k === 0 ? "第 1 題沒有返回箭頭" : `第 ${n} 題左上角有返回箭頭圓鈕`, k === 0 ? !back : !!back && back.getAttribute("aria-label") === "返回上一題" && hasIcon(back) && /\.fback \{[^}]*border-radius: 50%/.test(html));
    rows.push(SEC[k] + " " + b.prog());
    answer[k]();
    if (k < 6) b.act("fnext");
  }
  console.log("  走過：" + rows.join(" → "));
  ok("七題的段落名稱依序是 照顧需求、日常生活、長照評估、白天照顧、居住地、確診狀況、津貼", rows.map((r) => r.split(" ")[0]).join() === SEC.join());
}

// 2. 方塊選項：打勾、aria、複選與單選
{
  const b = boot(); const { $ } = b;
  b.start();
  const tiles = () => [...b.d.querySelectorAll("#form-card .otile")];
  const checks = () => tiles().filter((t) => t.querySelector(".otile-check"));
  ok("分類題 7 個方塊，每個有 Lucide 線條圖示與文字，一開始都沒有打勾", tiles().length === 7 && tiles().every((t) => hasIcon(t.querySelector(".otile-ic")) && t.querySelector(".otile-t").textContent.length > 1 && t.getAttribute("aria-pressed") === "false") && checks().length === 0);
  b.opt("topic", "白天有人照顧");
  const t1 = b.optEl("topic", "白天有人照顧");
  ok("選了「白天有人照顧」：右上角出現藍色圓形打勾、外框變藍、aria-pressed＝true", t1.getAttribute("aria-pressed") === "true" && t1.classList.contains("is-on") && !!t1.querySelector(".otile-check svg path") && /\.otile-check \{[^}]*border-radius: 50%; background: var\(--color-primary\)/.test(html) && /\.otile\.is-on \{[^}]*border-color: var\(--color-primary\)/.test(html));
  b.opt("topic", "經濟補助"); b.opt("topic", "預防走失");
  ok("分類題可複選：再點兩個，三個都 aria-pressed＝true、都有打勾", b.onVals("topic").join() === "白天有人照顧,經濟補助,預防走失" && checks().length === 3, b.onVals("topic").join());
  b.opt("topic", "經濟補助");
  ok("再點一次已選的方塊就取消：剩兩個，被取消的打勾消失", b.onVals("topic").join() === "白天有人照顧,預防走失" && checks().length === 2 && b.optEl("topic", "經濟補助").getAttribute("aria-pressed") === "false" && !b.optEl("topic", "經濟補助").querySelector(".otile-check"));
  b.act("fnext"); b.act("fskip"); // 第 3 題：長照評估（單選）；第 2 題日常生活跳過
  ok("長照評估題是單選：3 個方塊，role＝radio、aria-checked，放在 radiogroup 裡", b.title() === "有沒有照管專員到家裡評估過？" && tiles().length === 3 && tiles().every((t) => t.getAttribute("role") === "radio" && t.getAttribute("aria-checked") === "false") && $("form-card").querySelector('[role="radiogroup"]'));
  b.opt("ltc", "none");
  ok("單選：選了「還沒有」→ 只有它 aria-checked＝true、有打勾", b.onVals("ltc").join() === "none" && checks().length === 1 && b.optEl("ltc", "none").getAttribute("aria-checked") === "true");
  b.opt("ltc", "have");
  ok("單選切換：改選「有」→「還沒有」變成不選、打勾移到「有」，同題永遠只有一個打勾", b.onVals("ltc").join() === "have" && checks().length === 1 && !!b.optEl("ltc", "have").querySelector(".otile-check") && b.optEl("ltc", "none").getAttribute("aria-checked") === "false");
  b.opt("ltc", "have");
  ok("單選題再點已選的方塊：維持選中，不會變成沒有答案", b.onVals("ltc").join() === "have");
  b.act("fnext");
  ok("下一題後回到上一題：剛選的答案還在", (b.act("fprev"), b.title() === "有沒有照管專員到家裡評估過？" && b.isOn("ltc", "have")));
  const tipIcons = new Set(); // 圖示不重複的程度：每題內的方塊圖示各不相同
  [["ltc", ["have", "none", "unsure"]]].forEach(([q, vs]) => vs.forEach((v) => tipIcons.add(b.optEl(q, v).querySelector("svg").innerHTML)));
  ok("同一題內每個方塊的圖示各不相同", tipIcons.size === 3);
}

// 3. 居住地題：縣市＋行政區兩個下拉並排，確認框
{
  const b = boot(); const { $ } = b;
  b.start(); b.act("fskip"); b.act("fskip"); b.act("fskip");
  ok("縣市功能打開時，第 4 題是居住地（沒選白天照顧也會問）：兩個下拉、確認框「已選」＋大字「臺北市」", b.title() === "住在哪個縣市、哪一區？" && $("fsection").textContent === "居住地" && !!$("fq-city") && !!$("fq-district") && $("fconfirm-v").textContent === "臺北市" && $("fconfirm").querySelector(".fconfirm-k").textContent === "已選");
  b.sel("大安區");
  ok("選臺北市大安區：確認框大字「臺北市大安區」", $("fconfirm-v").textContent === "臺北市大安區" && hasIcon($("fconfirm")));
  b.selCity("newtaipei"); b.sel("板橋區");
  ok("改選新北市板橋區：確認框大字「新北市板橋區」", $("fconfirm-v").textContent === "新北市板橋區");
  ok("確認框的字比一般內文大（大字樣式）", /\.fconfirm-v \{[^}]*font-size: 1\.6rem/.test(html));
}
{
  const b = bootT(); const { $ } = b;
  b.start(); b.opt("topic", "白天有人照顧"); b.act("fnext"); b.act("fskip"); b.act("fskip"); b.act("fskip");
  ok("只有臺北市的版本：居住地題只有行政區下拉（沒有縣市下拉），題目「住在哪一區？」，沒有事實句，只放圖", b.title() === "住在哪一區？" && !$("fq-city") && !!$("fq-district") && !$("form-card").querySelector(".ffact") && !!$("form-card").querySelector(".fillus"));
  b.sel("大安區");
  ok("只有臺北市的版本：確認框大字「臺北市大安區」，用途「列出這一區的日照中心」", $("fconfirm-v").textContent === "臺北市大安區" && $("fimpact").textContent === "用途：列出這一區的日照中心");
}

// 4. 修改模式、背景、手機版、整頁沒有憑證
{
  const b = boot(); const { d } = b;
  ok("首頁與列表沒有表單背景樣式；進表單才換成城市插畫＋淡藍漸層背景（--form-bg-image）", !d.body.classList.contains("is-form") && (b.start(), d.body.classList.contains("is-form")) && /--form-bg-image: url\("\.\.\/\.\.\/\.\.\/public\/illustrations\/form-background-city\.svg"\)[^;]*linear-gradient\(180deg, hsl\(205 85% 93%\), hsl\(210 75% 98%\)\);/.test(html) && /body\.is-form \{ background: var\(--form-bg-image\)/.test(html));
  ok("進表單後，頁面上方的大標題與說明收起，只剩卡片", b.$("hero").hidden === true);
  b.act("fresult");
  ok("看結果後回到一般背景，大標題回來", !d.body.classList.contains("is-form") && b.$("hero").hidden === false);
  b.start(); b.opt("topic", "預防走失"); b.act("fnext"); b.act("fskip"); b.opt("ltc", "none"); b.act("fresult");
  d.querySelector('#summary [data-act="edit-all"]').click();
  ok("從摘要按「修改回答」進表單：從第 1 題開始、保留原本的選擇，主按鈕寫「下一題」", b.view() === "form-view" && b.state().step === "topic" && b.isOn("topic", "預防走失") && d.querySelector('#form-card [data-act="fnext"]').textContent === "下一題");
  ok("卡片桌機寬度約 1100px、置中", /\.fcard \{[^}]*max-width: 1100px; margin: 0\.5rem auto 0;/.test(html));
  const m = html.slice(html.indexOf("@media (max-width: 760px)"), html.indexOf("</style>"));
  ok("手機（760px 以下）：左欄改成題目下方的小橫條，選項方塊兩欄，主按鈕滿版", /\.fbody \{ grid-template-columns: minmax\(0, 1fr\)/.test(m) && /\.fleft \{ flex-direction: row;/.test(m) && /\.fillus \.ic \{ width: 2\.25rem; height: 2\.25rem; \}/.test(m) && /\.otile \{ min-height: 3rem;/.test(m) && /\.otiles \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(m) && /\.fbtn \{ width: 100%/.test(m));
  const walk = [];
  const x = boot(); x.start(); x.opt("topic", "白天有人照顧"); x.opt("topic", "經濟補助");
  for (let g = 0; g < 8 && x.view() === "form-view"; g++) { walk.push(x.pageText()); x.act(g === 0 ? "fnext" : "fskip"); }
  ok("走完七題時，整頁文字（含收起的區塊）沒有「憑證」", walk.every((t) => !t.includes("憑證")) && !x.pageText().includes("憑證"));
  const ntx = boot(); ntx.browse(); ntx.d.querySelector('#f-city input[value="newtaipei"]').click(); ntx.d.querySelectorAll("#cards .card").forEach((c) => c.querySelector("summary").click());
  ok("新北市列表頁（含所有服務的說明）沒有「憑證」", !ntx.pageText().includes("憑證") && !html.includes("憑證"));
}

// 5. 用語、程式限制
{
  const outside = outsideRoster();
  const all = seen.join("\n");
  const ban = ["核定", "登記", "主管機關", "爰", "而非", "不僅", "請自行確認", "待確認", "未確認", "台北市", "不是…而是"];
  ok("表單文字與程式沒有禁用詞（共掃 " + seen.length + " 段）", seen.length === 7 && ban.filter((x) => outside.includes(x) || all.includes(x)).length === 0, ban.filter((x) => outside.includes(x) || all.includes(x)).join());
  ok("表單文字沒有 AI、智能、配對字樣", !/AI|智能|配對|✨|🤖/.test(all));
  ok("沒有 09 開頭號碼", !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(html) && !/(?<!\d)09\d{8}(?!\d)/.test(html));
  const script = html.slice(html.indexOf("<script>"), html.lastIndexOf("</script>"));
  ok("沒有用 fetch、localStorage、sessionStorage、cookie", !/fetch\(|localStorage|sessionStorage|document\.cookie/.test(script));
  ok("沒有 ApplyBoard 的名稱或圖檔；圖片只來自 public/illustrations/", !/ApplyBoard\.(com|png|svg)|applyboard\.com/i.test(html.replace(/\/\*[\s\S]*?\*\//g, "")) && (html.match(/<img[^>]*src="([^"$]+)"/g) || []).every((t) => t.includes("../../../public/illustrations/")));
  ok("檔內註解列出一題一頁表單用到的 Lucide 圖示名稱與 ISC 授權", /Lucide[\s\S]{0,80}ISC 授權/.test(html) && ["arrow-left", "check", "sparkles", "message-circle", "heart", "clipboard-check", "stethoscope", "search", "circle-check", "circle-x", "circle-help", "circle-minus", "user-x", "users", "user-check"].every((n) => html.includes(n + "（") || html.includes(n + "、") || html.includes(n + "，")));
  ok("沒有 chip 字樣", !/chip/i.test(html));
}
finish();
