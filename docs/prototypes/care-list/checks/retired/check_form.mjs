// 一題一頁的卡片表單：跳題、進度、答案如何影響結果、大型單選／複選卡
import fs from "node:fs";
import { bootT as boot, fill, ok, finish, html, jd, root, T, LTC_APPLY, LTC_PROGRESS, outsideRoster } from "./lib.mjs";

const seenText = []; // 表單、首頁、摘要出現過的文字，最後掃禁用詞
function note(b) { if (!b.$("form-view").hidden) seenText.push(b.$("form-card").textContent); if (!b.$("summary").hidden) seenText.push(b.$("summary").textContent); }

// dx 用「已確診」：懷疑／不確定會多問長輩身分題（2026-11-08 新增），那條路徑由 check_rules_1108.mjs 專門檢查
// 2026-11-08：多了日常生活題（life），排在分類題之後、長照評估題之前
const ANS = { life: "some", ltc: "none", day: "none", dx: "confirmed", aid: "yes" };
const K = { [T.life]: "life", [T.ltc]: "ltc", [T.day]: "day", [T.dx]: "dx", [T.aid]: "aid" };
// 依序答完整份表單，回傳走過的題目標題與進度字樣；每一題都檢查三個數字一致
function walk(b, topics, ans = ANS) {
  b.start();
  const titles = [], progs = [], nOk = [];
  for (let guard = 0; guard < 10 && b.view() === "form-view"; guard++) {
    note(b);
    const t = b.title(); titles.push(t); progs.push(b.prog());
    if (t === T.topic) topics.forEach((x) => b.opt("topic", x));
    else if (t === T.district) b.sel("大安區");
    else b.opt(K[t], ans[K[t]]);
    nOk.push(b.formN() === b.n() && b.n() === b.ids().length);
    b.act("fnext");
  }
  return { titles, progs, nOk };
}

// 1. 首頁進入表單與列表
{
  const b = boot();
  seenText.push(b.$("entry-view").textContent);
  ok("首頁左卡的「開始回答」進到第 1 題；一開始只看到首頁，表單與列表都收起", b.view() === "entry-view");
  b.start();
  ok("按「開始回答」進第 1 題", b.view() === "form-view" && b.title() === T.topic);
  ok("第 1 題沒有返回鈕（改版：返回箭頭從第 2 題才出現）", !b.d.querySelector('#form-card [data-act="fprev"]'));
  b.browse();
  ok("按「看全部服務」到列表，16 項全在，沒有摘要列", b.view() === "list-view" && b.ids().length === 16 && b.n() === 16 && b.$("summary").hidden);
  b.d.querySelector("#restart").click();
  ok("列表裡可以再按「開始回答」回到表單", b.view() === "form-view" && b.title() === T.topic);
}

// 2. 跳題與「共 M 題」
{
  const b = boot();
  b.start();
  ok("第 1 題：進度膠囊「1/4」（還沒選分類時只算一定會問的：分類、日常生活、長照評估、確診）", b.title() === T.topic && b.prog() === "1/4", b.prog());
  b.opt("topic", "白天有人照顧");
  ok("選了「白天有人照顧」，進度變成共 6 題", b.prog() === "1/6", b.prog());
  b.opt("topic", "經濟補助");
  ok("再選「經濟補助」，共 7 題", b.prog() === "1/7", b.prog());
  b.opt("topic", "白天有人照顧");
  ok("取消「白天有人照顧」，只剩經濟補助，共 6 題（2026-11-08 起經濟補助也問外籍看護，加上日常生活題）", b.prog() === "1/6", b.prog());
  ok("進度膠囊不再出現「最多」", !/最多/.test(b.$("form-card").textContent));
}
{
  const r = walk(boot(), ["預防走失"]);
  ok("第 1 題沒選「白天有人照顧」：不出現白天家裡有沒有人、住哪一區", r.titles.join("|") === [T.topic, T.life, T.ltc, T.dx].join("|"), r.titles.join("|"));
  ok("沒選經濟補助：不出現津貼題", !r.titles.includes(T.aid));
  ok("進度膠囊依序為 1/4、2/4、3/4、4/4", r.progs.join("|") === "1/4|2/4|3/4|4/4", r.progs.join("|"));
  ok("每答一題，表單下方 N、列表數字、實際列出的卡片數一致（預防走失）", r.nOk.every(Boolean), r.nOk.join());
}
{
  const r = walk(boot(), ["白天有人照顧"]);
  ok("選「白天有人照顧」：依序問 1 分類、2 日常生活、3 長照評估、4 白天有沒有人、5 行政區、6 確診", r.titles.join("|") === [T.topic, T.life, T.ltc, T.day, T.district, T.dx].join("|"), r.titles.join("|"));
  ok("白天路徑共 6 題，每題 N 一致", r.progs[5] === "6/6" && r.nOk.every(Boolean), r.progs.join("|"));
}
{
  const r = walk(boot(), ["經濟補助"]);
  ok("只選經濟補助：問外籍看護（2026-11-08 起）和津貼題，不問行政區，共 6 題", r.titles.join("|") === [T.topic, T.life, T.ltc, T.day, T.dx, T.aid].join("|") && r.progs[5] === "6/6", r.titles.join("|"));
  const r2 = walk(boot(), ["白天有人照顧", "經濟補助"]);
  ok("白天加經濟補助：7 題，津貼題排最後，每題 N 一致", r2.titles.length === 7 && r2.titles[6] === T.aid && r2.progs[6] === "7/7" && r2.nOk.every(Boolean), r2.titles.length + "");
}

// 3. N 與獨立算出的結果一致
{
  const b = boot();
  b.start();
  const exp = (topics, dxSuspect = false) => b.SVCS.filter((s) => topics.includes(s.topic) || (dxSuspect && s.id === "dementia_dx")).length;
  b.opt("topic", "白天有人照顧"); b.opt("topic", "經濟補助");
  ok("選白天＋經濟補助：N＝" + exp(["白天有人照顧", "經濟補助"]) + "（白天 4 項＋經濟補助 2 項，多選取聯集）", b.formN() === exp(["白天有人照顧", "經濟補助"]) && b.formN() === 6, b.formN() + "");
  b.act("fnext"); b.opt("life", "some");
  ok("答日常生活不改變 N", b.formN() === 6);
  b.act("fnext"); b.opt("ltc", "none");
  ok("答長照等級不改變 N", b.formN() === 6);
  b.act("fnext"); b.opt("day", "helper");
  ok("答白天有沒有人（外籍看護）只改排序，不改 N", b.formN() === 6);
  b.act("fnext"); b.sel("信義區");
  ok("答行政區不改 N", b.formN() === 6);
  b.act("fnext"); b.opt("dx", "suspect");
  ok("確診題選「懷疑」：多列失智症確診，N＝7，與列表一致", b.formN() === 7 && b.n() === 7 && b.ids().length === 7, b.formN() + "");
  b.opt("dx", "confirmed");
  ok("改選「已確診」：N 回到 6", b.formN() === 6 && b.ids().length === 6);
}

// 4. 跳過全部題目等同直接瀏覽
{
  const a = boot(); a.browse();
  const b = boot(); b.start();
  b.act("fskip"); b.act("fskip"); b.act("fskip"); b.act("fskip");
  ok("連按四次「跳過這題」（分類、日常生活、長照評估、確診）後直接進到列表", b.view() === "list-view");
  ok("列表內容與「看全部服務」逐字相同", b.$("results").innerHTML === a.$("results").innerHTML && b.ids().length === 16);
  ok("篩選區、數字、清除鈕、摘要列都和直接瀏覽相同", b.$("filters").innerHTML === a.$("filters").innerHTML && b.$("count").innerHTML === a.$("count").innerHTML && b.$("clear-top").hidden === a.$("clear-top").hidden && b.$("summary").hidden === true);
  ok("沒有任何答案帶進篩選狀態", JSON.stringify(b.state().f) === JSON.stringify(a.state().f) && b.state().district === "");
}
{
  const b = boot(); b.start();
  b.act("fresult");
  ok("第 1 題按「直接看結果」：進列表、16 項、沒有摘要", b.view() === "list-view" && b.n() === 16 && b.$("summary").hidden);
}

// 5. 第 2 題三種答案
{
  const run = (v) => { const b = boot(); b.start(); b.opt("topic", "白天有人照顧"); b.act("fnext"); b.act("fskip"); b.opt("ltc", v); b.act("fresult"); return b; };
  const links = (b, id) => [...b.card(id).querySelectorAll(".next-step a")].map((a) => a.getAttribute("href"));
  const THREE = ["home_care", "day_care", "family_care"];
  const none = run("none");
  const ns = (b) => b.d.querySelector("#ltc-bundle .ltc-foot .next-step"); const nl = (b) => [...ns(b).querySelectorAll("a")].map((a) => a.getAttribute("href")).join();
  ok("答「還沒有」：長照卡底寫「下一步　線上提出申請」，網址＝json 的 ltc_apply（2026-11-08 起長照合併成一張卡，下一步只出現一次）", ns(none) && ns(none).textContent.startsWith("下一步") && ns(none).textContent.includes("線上提出申請") && nl(none) === LTC_APPLY, LTC_APPLY);
  const uns = run("unsure");
  ok("答「不確定」：長照卡底寫「查詢申辦進度」，網址＝json 的 ltc_progress", ns(uns) && ns(uns).textContent.includes("查詢申辦進度") && nl(uns) === LTC_PROGRESS, LTC_PROGRESS);
  const have = run("have");
  ok("答「有」：長照卡底寫「聯絡你的個管師」，沒有申請或查詢連結", ns(have) && ns(have).textContent.includes("聯絡你的個管師") && !ns(have).querySelector("a"));
  ok("下一步只在長照卡底出現一次，長照子卡與外籍看護卡都沒有", [none, uns, have].every((b) => b.d.querySelectorAll(".next-step").length === 1 && !b.d.querySelector(".card .next-step")));
  const skip = boot(); skip.start(); skip.opt("topic", "白天有人照顧"); skip.act("fnext"); skip.act("fskip"); skip.act("fskip"); skip.act("fresult");
  ok("第 2 題跳過：卡片沒有下一步那一行", skip.d.querySelectorAll(".next-step").length === 0);
  const all = boot(); all.browse();
  ok("沒答第 2 題時，16 張卡裡沒有任何下一步那一行", all.d.querySelectorAll(".next-step").length === 0);
}

// 6. 第 3 題排序與外籍看護
{
  const go = (day) => { const b = boot(); b.start(); b.opt("topic", "白天有人照顧"); b.act("fnext"); b.act("fskip"); b.act("fskip"); b.opt("day", day); b.act("fresult"); return b; };
  const none = go("none"), fam = go("family"), hp = go("helper");
  ok("沒有人在家：日照、家托、居家，外籍看護在後", none.ids().join() === "day_care,family_care,home_care,foreign_carer", none.ids().join());
  ok("有家人在家：居家、日照、家托", fam.ids().join() === "home_care,day_care,family_care,foreign_carer", fam.ids().join());
  ok("有外籍看護：長照卡裡日照、家托在前，居家服務排最後", [...hp.d.querySelectorAll("#ltc-bundle .card")].map((c) => c.dataset.id).join() === "day_care,family_care,home_care", hp.ids().join());
  ok("有外籍看護：居家服務卡標「家中有外籍看護時，不能使用居家服務。」，其他卡沒有", hp.card("home_care").querySelector(".blocked").textContent === "家中有外籍看護時，不能使用居家服務。" && hp.d.querySelectorAll(".blocked").length === 1);
  ok("沒有人、有家人時不標不能使用", none.d.querySelectorAll(".blocked").length === 0 && fam.d.querySelectorAll(".blocked").length === 0);
  const ai = fs.readFileSync(root + "/docs/prototypes/ai-input/index.html", "utf8");
  const m = ai.match(/function rankServices\(day\) \{[\s\S]*?\n\}/)[0].replace(/\r/g, "");
  const mine = html.match(/function rankServices\(day\) \{[\s\S]*?\n\}/)[0].replace(/\r/g, "");
  ok("排序規則與 ai-input 的 rankServices() 逐字相同", m === mine);
  const b = boot(); b.start(); b.opt("topic", "預防走失");
  ok("沒選白天有人照顧：居家服務不在列表，也不會被標不能使用", !b.ids().includes("home_care") && b.d.querySelectorAll(".blocked").length === 0);
}

// 7. 第 4 題行政區
{
  const b = boot(); b.start(); b.opt("topic", "白天有人照顧"); b.act("fnext"); b.act("fskip"); b.act("fskip"); b.act("fskip");
  ok("第 5 題題目是「住在哪一區？」，12 區下拉", b.title() === T.district && b.d.querySelectorAll("#fq-district option").length === 13);
  b.sel("大安區");
  b.act("fresult");
  const dean = b.DATA.dayCenters.taipei.rows.filter((c) => c.district === "大安區").length;
  ok("選大安區：state.district＝大安區，日照卡列出 " + dean + " 家", b.state().district === "大安區" && b.card("day_care").querySelector(".near summary").textContent === `這一區有 ${dean} 家日照中心`);
  ok("列表上方篩選區的行政區下拉同步顯示大安區", b.$("district").value === "大安區");
}

// 8. 第 5 題懷疑失智
{
  const go = (v, topics) => { const b = boot(); b.start(); topics.forEach((t) => b.opt("topic", t)); b.act("fnext"); b.act("fskip"); b.act("fskip"); if (topics.includes("白天有人照顧")) { b.act("fskip"); b.act("fskip"); } b.opt("dx", v); b.act("fresult"); return b; };
  const s1 = go("suspect", ["預防走失"]);
  ok("選「懷疑」：失智症確診排在結果第一位並標「建議先做」", s1.ids()[0] === "dementia_dx" && s1.card("dementia_dx").querySelector(".flag").textContent === "建議先做", s1.ids().join());
  ok("懷疑時即使分類沒選「其他」也會列出，其餘仍是預防走失 3 項，N＝4", s1.ids().length === 4 && s1.n() === 4);
  const s2 = go("suspect", ["白天有人照顧"]);
  // 2026-11-08：結果分「申請長照」「長照以外的照護資源」兩個區塊，失智症確診是長照以外的資源，在自己那一區塊裡排第一位
  ok("白天路徑選懷疑：申請長照區塊在上（居家、日照、家托），長照以外的區塊裡失智症確診排第一、外籍看護在後", s2.ids().join() === "home_care,day_care,family_care,dementia_dx,foreign_carer", s2.ids().join());
  const c = go("confirmed", ["預防走失"]), u = go("unsure", ["預防走失"]);
  ok("已確診、不確定：不插隊、不標「建議先做」", [c, u].every((b) => !b.ids().includes("dementia_dx") && b.d.querySelectorAll(".flag").length === 0));
  const o = go("suspect", ["其他"]);
  ok("分類本來就含其他時，懷疑也只有失智症確診被移到第一位", o.ids().join() === "dementia_dx,residential,home_medical", o.ids().join());
}

// 9. 附加題：津貼
{
  const go = (v) => { const b = boot(); b.start(); b.opt("topic", "經濟補助"); b.act("fnext"); b.act("fskip"); b.act("fskip"); b.act("fskip"); b.act("fskip"); ok("經濟補助路徑第 6 題才是津貼題（日常生活、長照評估、外籍看護、確診之後），題目「長輩有沒有領中低收入老人生活津貼？」", b.title() === T.aid && b.prog() === "6/6"); b.opt("aid", v); b.act("fresult"); return b; };
  const sa = go("yes");
  ok("答「有」：中低收入老人特別照顧津貼標「可能適合」，其他卡沒有", sa.card("special_allowance").querySelector(".flag").textContent === "可能適合" && sa.d.querySelectorAll(".flag").length === 1);
  const no = go("no");
  const cond = no.SVCS.find((s) => s.id === "special_allowance").city.taipei.more[0];
  ok("答「沒有」：該卡寫檔內原文條件（受照顧者條件：領有中低收入老人生活津貼…），沒有「可能適合」", no.card("special_allowance").querySelector(".cond").textContent === cond && cond.includes("領有中低收入老人生活津貼") && no.d.querySelectorAll(".flag").length === 0, cond);
  ok("該句原文也在資料檔 json 或原型資料裡，沒有自創條件", html.includes(cond));
  const de = go("decline");
  ok("答「不想回答」：該卡沒有標示、沒有條件句，津貼題不影響 N", de.d.querySelectorAll(".flag, .cond").length === 0 && de.n() === 2);
  ok("答「不想回答」：答案摘要不顯示這題", !de.$("summary").textContent.includes("津貼") && de.sumItems().join("・") === "經濟補助");
  const b = boot(); b.start(); b.opt("topic", "預防走失"); b.act("fnext"); b.act("fskip"); b.act("fskip");
  ok("沒選經濟補助：第 4 題是確診題，沒有津貼題", b.title() === T.dx && !b.d.getElementById("form-card").textContent.includes("津貼"));
}

// 10. 摘要與修改
{
  const b = boot(); b.start();
  b.opt("topic", "白天有人照顧"); b.act("fnext");
  b.act("fskip"); // 日常生活題跳過，摘要列沒有它
  b.opt("ltc", "none"); b.act("fnext");
  b.opt("day", "none"); b.act("fnext");
  b.sel("大安區"); b.act("fnext");
  b.act("fskip");
  note(b);
  ok("答完進列表，摘要列：「依你的回答篩選」＋白天有人照顧・還沒有照管專員評估・沒有人在家・大安區", b.view() === "list-view" && b.$("summary").textContent.startsWith("依你的回答篩選") && b.sumItems().join("・") === "白天有人照顧・還沒有照管專員評估・沒有人在家・大安區", b.sumItems().join("・"));
  // 2026-11-08 再改：日常生活題被跳過，摘要列多一個「補答」（Codex 審查報告 4）；「修改回答」仍只有一個
  ok("摘要只有一個「修改回答」按鈕（2026-11-08 研究者：篩選按鈕只要一個），跳過題目另有「補答」", b.d.querySelectorAll("#summary [data-act='edit-all']").length === 1 && b.d.querySelector("#summary [data-act='edit-all']").textContent === "修改回答" && [...b.d.querySelectorAll("#summary [data-act='edit']")].every((x) => x.textContent === "補答" && !!x.closest(".sum-item--skipped")));
  ok("答案帶進左側篩選：「照顧需求」勾了白天有人照顧", b.checked("topic").join() === "白天有人照顧" && b.$("district").value === "大安區");
  ok("目前結果：居家、日照、家托、外看，日照排最前", b.ids().join() === "day_care,family_care,home_care,foreign_carer" && b.n() === 4);
  b.edit("day");
  ok("按「修改回答」從第 1 題重走，走到白天照顧題時顯示原本的選擇", b.view() === "form-view" && b.title() === T.day && b.isOn("day", "none"));
  b.opt("day", "helper"); b.editDone();
  ok("改成有外籍看護後回到列表，結果跟著變（長照卡裡居家排最後、標不能使用）、摘要同步", b.view() === "list-view" && [...b.d.querySelectorAll("#ltc-bundle .card")].at(-1).dataset.id === "home_care" && !!b.card("home_care").querySelector(".blocked") && b.sumItems().includes("有外籍看護") && !b.sumItems().includes("沒有人在家"), b.ids().join());
  b.edit("district"); b.sel("信義區"); b.editDone();
  const xin = b.DATA.dayCenters.taipei.rows.filter((c) => c.district === "信義區").length;
  ok("改行政區為信義區：日照卡變成 " + xin + " 家，摘要同步", b.card("day_care").querySelector(".near summary").textContent === `這一區有 ${xin} 家日照中心` && b.sumItems().at(-1) === "信義區");
  b.edit("ltc"); b.opt("ltc", "have"); b.editDone();
  ok("改長照等級為「有」：長照卡底的下一步變成聯絡個管師", b.d.querySelector("#ltc-bundle .ltc-foot .next-step").textContent.includes("聯絡你的個管師") && b.sumItems().includes("照管專員評估過了"));
  b.edit("topic"); b.opt("topic", "預防走失"); b.editDone();
  ok("第 1 題加選「預防走失」：結果多 3 項（共 7 項），摘要同步", b.n() === 7 && b.sumItems()[0] === "白天有人照顧、預防走失", b.n() + " " + b.sumItems()[0]);
  b.edit("topic"); b.opt("topic", "白天有人照顧"); b.editDone();
  ok("第 1 題拿掉「白天有人照顧」：結果剩預防走失 3 項，摘要不再有人在家與行政區", b.n() === 3 && b.sumItems().join("・") === "預防走失・照管專員評估過了" && b.d.querySelectorAll(".blocked").length === 0, b.sumItems().join("・"));
  const c = boot(); c.start(); c.opt("topic", "預防走失"); c.act("fnext"); c.act("fskip"); c.act("fskip"); c.act("fskip");
  c.edit("topic"); c.opt("topic", "白天有人照顧");
  const seen = []; for (let i = 0; i < 8 && c.view() === "form-view"; i++) { seen.push(c.title()); c.forward(); }
  ok("修改第 1 題後多出來的題目（白天有沒有人）會在重走時問到，不會漏", seen.includes(T.day), seen.join(" / "));
  // 在列表勾選篩選時，答案摘要同步
  const e = boot(); fill(e, { topics: ["預防走失"], ltc: "none" });
  e.tick("topic", "經濟補助");
  ok("列表勾選篩選時，摘要的分類同步（依分類固定順序：經濟補助、預防走失）", e.sumItems()[0] === "經濟補助、預防走失", e.sumItems()[0]);
}

// 11. 方塊單選／複選、導覽按鈕、用途（改版：選項由 checkbox／radio 改成方塊按鈕，複選用 aria-pressed、單選用 aria-checked）
{
  const b = boot(); b.start();
  const cards = () => [...b.d.querySelectorAll("#form-card .otile")];
  const isOn = (c) => c.getAttribute("aria-pressed") === "true" || c.getAttribute("aria-checked") === "true";
  ok("第 1 題（可複選）：7 個選項都是帶 aria-pressed 的方塊按鈕，有「可以複選。」", cards().length === 7 && cards().every((c) => c.tagName === "BUTTON" && c.hasAttribute("aria-pressed")) && b.$("form-card").textContent.includes("可以複選。"));
  b.opt("topic", "白天有人照顧"); b.opt("topic", "經濟補助");
  ok("複選：兩個方塊同時 aria-pressed＝true，外框樣式靠 .is-on", cards().filter(isOn).length === 2 && cards().filter((c) => c.classList.contains("is-on")).length === 2 && /\.otile\.is-on \{[^}]*border-color: var\(--color-primary\)/.test(html));
  ok("沒有 chip 樣式或元素", !/chip/.test(html));
  const impacts = {}, types = {};
  for (let g = 0; g < 8 && b.view() === "form-view"; g++) {
    const t = b.title();
    impacts[t] = b.$("fimpact").textContent;
    types[t] = [...new Set(cards().map((c) => (c.hasAttribute("aria-pressed") ? "pressed" : "") + (c.hasAttribute("aria-checked") ? "radio" : "")))].join();
    const btns = [...b.d.querySelectorAll("#form-card .fcta button")].map((x) => x.textContent);
    if (g === 0) ok("每張卡底部有「下一題」，下方有「跳過這題」「直接看結果」兩個文字按鈕", btns.join("|") === "下一題|跳過這題|直接看結果", btns.join("|"));
    if (t === T.district) { b.sel("大安區"); b.act("fnext"); } else if (t === T.topic) b.act("fnext"); else b.act("fskip");
  }
  console.log("  用途（實際文字）：");
  Object.entries(impacts).forEach(([t, x]) => console.log("   - " + t + " → " + x));
  const want = { [T.topic]: "用途：決定列出哪些服務", [T.life]: "用途：決定先看申請長照，還是先看長照以外的資源", [T.ltc]: "用途：決定每項服務的下一步", [T.day]: "用途：決定居家、日照、家托的順序", [T.district]: "用途：列出這一區的日照中心", [T.dx]: "用途：懷疑失智時，先列確診服務", [T.aid]: "用途：判斷特別照顧津貼是否適合" };
  ok("七題的「用途：…」文字與用語表相同（日常生活題是 2026-11-08 新增）", Object.keys(impacts).length === 7 && Object.entries(want).every(([t, x]) => impacts[t] === x), JSON.stringify(impacts));
  ok("單選題（日常生活、長照等級、白天有沒有人、確診、津貼）是 role=radio＋aria-checked，分類題是 aria-pressed，行政區題沒有方塊", types[T.life] === "radio" && types[T.ltc] === "radio" && types[T.day] === "radio" && types[T.dx] === "radio" && types[T.aid] === "radio" && types[T.topic] === "pressed" && types[T.district] === "", JSON.stringify(types));
  const r = boot(); r.start(); r.opt("topic", "白天有人照顧"); r.act("fnext"); r.act("fskip"); r.opt("ltc", "none");
  ok("單選：選了「還沒有」，同題的「有」「不確定」不是選中；改選後只剩一個", r.onVals("ltc").join() === "none" && (r.opt("ltc", "have"), r.onVals("ltc").join() === "have"));
  r.opt("ltc", "none"); r.act("fnext");
  r.act("fprev");
  ok("返回箭頭回到前一題，原本的答案還在", r.title() === T.ltc && r.isOn("ltc", "none"));
  ok("回到第 1 題後，返回鈕消失", (r.act("fprev"), r.act("fprev"), r.title() === T.topic && !r.d.querySelector('#form-card [data-act="fprev"]')));
  const d2 = boot(); d2.start();
  ok("沒選任何分類時，第 1 題的「下一題」停用，要跳過請用「跳過這題」", d2.d.querySelector('[data-act="fnext"]').disabled === true);
  d2.opt("topic", "出門就醫");
  ok("選了之後「下一題」可按", d2.d.querySelector('[data-act="fnext"]').disabled === false);
  const e = boot(); e.start(); e.opt("topic", "預防走失"); e.act("fnext"); e.act("fskip"); e.act("fskip");
  ok("最後一題主按鈕寫「看結果」", e.d.querySelector('[data-act="fnext"]').textContent === "看結果");
}

// 12. 不存答案、用語
{
  const b = boot(); b.start(); b.opt("topic", "白天有人照顧"); b.act("fnext"); b.act("fskip"); b.opt("ltc", "none");
  ok("答案不寫進任何儲存空間（localStorage、sessionStorage、cookie 皆空）", b.w.localStorage.length === 0 && b.w.sessionStorage.length === 0 && b.d.cookie === "");
  const script = html.slice(html.indexOf("<script>"), html.lastIndexOf("</script>"));
  ok("沒有用 fetch、localStorage、sessionStorage、cookie", !/fetch\(|localStorage|sessionStorage|document\.cookie/.test(script));
  const all = seenText.join("\n");
  ok("表單、首頁、摘要的文字沒有 AI、智能、配對、圖示字樣（共掃 " + seenText.length + " 段）", seenText.length > 20 && !/AI|智能|配對|✨|🤖/.test(all));
  const outside = outsideRoster();
  const ban = ["核定", "登記", "主管機關", "爰", "而非", "不僅", "請自行確認", "待確認", "未確認", "台北市"];
  ok("禁用詞為 0", ban.filter((x) => outside.includes(x) || all.includes(x)).length === 0, ban.filter((x) => outside.includes(x)).join());
  ok("沒有 09 開頭號碼", !/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/.test(html));
  ok("沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}
finish();
