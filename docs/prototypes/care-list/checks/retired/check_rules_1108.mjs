// 2026-11-08 研究者採用的 6 條資格判斷規則（docs/資格規則表_草稿_2026-11-08.md 第六節）＋長照評估題改問法
// 1 特別照顧津貼：家裡有外籍看護 → 不能用
// 2 津貼題答「沒有」：維持要評估才知道（鎖住現況，不擋、不標可能適合）
// 3 外籍看護題：選「經濟補助」也要問
// 4 已有照管專員評估：6 項長照服務維持要評估才知道（鎖住現況，不升級）
// 5 長輩身分題：複選，只在長照評估還沒有／不確定、確診懷疑／不確定時問，放在確診題之後
// 6 居家服務不能用的說明加外看空窗期例外
// 7 長照評估題的題目與選項不出現「長照等級」「2 級」「CMS」
import { boot, fill, ok, finish, T } from "./lib.mjs";

const LTC6 = ["home_care", "day_care", "family_care", "respite", "aids_ltc", "transport"];
const ALL_TOPICS = ["白天有人照顧", "讓自己喘口氣", "出門就醫", "輔具與居家改善", "經濟補助", "預防走失", "其他"];
const run = (a) => fill(boot(), a);
const text = (el) => (el ? el.textContent : "");
const q = (b, id, sel) => b.card(id) && b.card(id).querySelector(sel);

/* 一路走到最後，回傳走過的題目標題（每一題的內容不動，只選指定答案或跳過） */
function walkTitles(a) {
  const b = boot(); b.start();
  const titles = [];
  for (let g = 0; g < 12 && b.view() === "form-view"; g++) {
    const t = b.title(); titles.push(t);
    const k = Object.entries(T).find(([, v]) => v === t)?.[0];
    if (k === "topic") { (a.topics || []).forEach((x) => b.opt("topic", x)); b.act(a.topics && a.topics.length ? "fnext" : "fskip"); }
    else if (k === "elder") { if (a.elder) { a.elder.forEach((x) => b.opt("elder", x)); b.act("fnext"); } else b.act("fskip"); }
    else if (k === "district" || k === "place") b.act("fskip");
    else if (a[k]) { b.opt(k, a[k]); b.act("fnext"); }
    else b.act("fskip");
  }
  return titles;
}

// ===== 規則 1：特別照顧津貼，有外籍看護 → 不能用 =====
{
  const hp = run({ topics: ["經濟補助", "預防走失"], day: "helper", aid: "yes" });
  const blk = q(hp, "special_allowance", ".blocked");
  ok("規則 1：選經濟補助、有外籍看護：特別照顧津貼卡標「不能申請」，原因寫官方條件「未僱用看護（傭）」", !!blk && text(blk).includes("未僱用看護") && text(blk).includes("不能申請"), text(blk));
  ok("規則 1：即使津貼題答「有領」，也不標「可能適合」", !q(hp, "special_allowance", ".flag--maybe"));
  ok("規則 1：不能用的津貼卡排到列表最後（跟居家服務被擋時一樣）", hp.ids().at(-1) === "special_allowance", hp.ids().join());
  const fam = run({ topics: ["經濟補助", "預防走失"], day: "family", aid: "yes" });
  ok("規則 1：有家人在家、津貼答「有領」：照舊標「可能適合」，沒有不能申請", !!q(fam, "special_allowance", ".flag--maybe") && !q(fam, "special_allowance", ".blocked"));
  const nt = run({ topics: ["經濟補助"], city: "newtaipei", day: "helper", aid: "yes" });
  ok("規則 1：新北市也一樣（官方頁面同樣寫「未僱用看護(傭)」）", nt.state().city === "newtaipei" && !!q(nt, "special_allowance", ".blocked") && !q(nt, "special_allowance", ".flag--maybe"));
  const both = run({ topics: ["白天有人照顧", "經濟補助"], day: "helper", aid: "yes" });
  ok("規則 1：白天加經濟補助、有外籍看護：居家服務與津貼各一個不能用", both.d.querySelectorAll(".blocked").length === 2 && !!q(both, "home_care", ".blocked") && !!q(both, "special_allowance", ".blocked"));
  const skipDay = run({ topics: ["經濟補助"], aid: "yes" });
  ok("規則 1：外看題跳過：不擋，照舊標「可能適合」", !q(skipDay, "special_allowance", ".blocked") && !!q(skipDay, "special_allowance", ".flag--maybe"));
}

// ===== 規則 2（鎖住現況）：津貼題答「沒有」維持要評估才知道 =====
{
  for (const day of ["none", "family"]) {
    const b = run({ topics: ["經濟補助"], day, aid: "no" });
    ok(`規則 2：津貼答「沒有」、外看題答 ${day}：津貼卡仍列出，不擋、不標可能適合，只顯示「領有中低收入老人生活津貼」這條條件`,
      b.ids().includes("special_allowance") && !q(b, "special_allowance", ".blocked") && !q(b, "special_allowance", ".flag--maybe") && text(q(b, "special_allowance", ".cond")).includes("領有中低收入老人生活津貼"), text(q(b, "special_allowance", ".cond")));
  }
  const d = run({ topics: ["經濟補助"], day: "none", aid: "decline" });
  ok("規則 2：津貼答「不想回答」同樣不擋", d.ids().includes("special_allowance") && !q(d, "special_allowance", ".blocked") && !q(d, "special_allowance", ".flag--maybe"));
  const sk = run({ topics: ["經濟補助"], day: "none" });
  ok("規則 2：津貼題跳過同樣不擋、不標", sk.ids().includes("special_allowance") && !q(sk, "special_allowance", ".blocked") && !q(sk, "special_allowance", ".flag--maybe"));
}

// ===== 規則 3：外籍看護題，選「經濟補助」也要問 =====
{
  const only = walkTitles({ topics: ["經濟補助"] });
  // 縣市功能打開（目前的版本）時，居住地題（縣市＋行政區）每次都會問
  // 2026-11-08：分類題之後多了日常生活題（T.life），其餘順序不變
  ok("規則 3：只選經濟補助：問外籍看護，位置在長照評估之後、居住地與確診之前", only.join("|") === [T.topic, T.life, T.ltc, T.day, T.place, T.dx, T.aid].join("|"), only.join("|"));
  const day = walkTitles({ topics: ["白天有人照顧"] });
  ok("規則 3：只選白天有人照顧：照舊問外籍看護和居住地", day.join("|") === [T.topic, T.life, T.ltc, T.day, T.place, T.dx].join("|"), day.join("|"));
  const none = walkTitles({ topics: ["預防走失"] });
  ok("規則 3：選預防走失（沒選白天或經濟補助）：不問外籍看護", !none.includes(T.day), none.join("|"));
  const b = boot(); b.start(); b.opt("topic", "經濟補助"); b.act("fnext"); b.act("fskip"); b.act("fskip");
  ok("規則 3：只選經濟補助時外看題的用途改寫成津貼（不說「居家、日照、家托的順序」）", b.title() === T.day && b.$("fimpact").textContent === "用途：判斷特別照顧津貼能不能申請", b.$("fimpact").textContent);
  const w = boot(); w.start(); w.opt("topic", "白天有人照顧"); w.act("fnext"); w.act("fskip"); w.act("fskip");
  ok("規則 3：選白天有人照顧時外看題的用途維持原文", w.$("fimpact").textContent === "用途：決定居家、日照、家托的順序");
}

// ===== 規則 4（鎖住現況）：已有照管專員評估，6 項長照服務維持要評估才知道 =====
{
  const have = run({ topics: ALL_TOPICS.slice(0, 4), ltc: "have", day: "family", dx: "confirmed" });
  const cards = LTC6.map((id) => have.card(id));
  ok("規則 4：答「有，評估過了」：6 項長照服務卡都在", cards.every(Boolean) && have.d.querySelectorAll("#ltc-bundle .card").length === 6);
  ok("規則 4：6 項長照服務卡都沒有「可能適合」「建議先做」標示，也沒有不能使用（沒有升級）", cards.every((c) => !c.querySelector(".flag") && !c.querySelector(".blocked")) && have.d.querySelectorAll("#ltc-bundle .flag").length === 0);
  ok("規則 4：長照卡的說明仍是「照管專員到家評估後，才決定能用哪幾項」", text(have.d.querySelector("#ltc-bundle .ltc-lead")).includes("照管專員到家評估後，才決定能用哪幾項"));
  ok("規則 4：只有下一步變成「聯絡你的個管師」，沒有改歸類", text(have.d.querySelector("#ltc-bundle .next-step")).includes("聯絡你的個管師"));
  const none = run({ topics: ALL_TOPICS.slice(0, 4), ltc: "none", day: "family", dx: "confirmed" });
  const sameClass = (x) => LTC6.map((id) => [id, !!x.card(id).querySelector(".flag"), !!x.card(id).querySelector(".blocked")].join()).join("|");
  ok("規則 4：答「有」和答「還沒有」，6 項長照服務的標示完全一樣", sameClass(have) === sameClass(none), sameClass(have));
}

// ===== 規則 5：長輩身分題 =====
{
  // 出現條件：長照評估 × 確診，16 種組合
  const L = { have: "have", none: "none", unsure: "unsure", skip: undefined }, D = { confirmed: "confirmed", suspect: "suspect", unsure: "unsure", skip: undefined };
  const bad = [];
  for (const [lk, lv] of Object.entries(L)) for (const [dk, dv] of Object.entries(D)) {
    const t = walkTitles({ topics: ["預防走失"], ltc: lv, dx: dv });
    const want = (lv === undefined || ["none", "unsure"].includes(lv)) && ["suspect", "unsure"].includes(dv);
    const i = t.indexOf(T.elder);
    const good = want ? i === t.indexOf(T.dx) + 1 : i < 0;
    if (!good) bad.push(`${lk}/${dk}:${t.join(">")}`);
  }
  ok("規則 5：長輩身分題只在「長照評估 還沒有／不確定／跳過」且「確診 懷疑／不確定」時出現，而且緊接在確診題之後（16 種組合全對）", bad.length === 0, bad.join(" ; "));
  const withAid = walkTitles({ topics: ["經濟補助"], ltc: "none", dx: "suspect" });
  ok("規則 5：有津貼題時，長輩身分題在確診題之後、津貼題之前", withAid.join("|") === [T.topic, T.life, T.ltc, T.day, T.place, T.dx, T.elder, T.aid].join("|"), withAid.join("|"));

  // 題目本身
  const b = boot(); b.start(); b.opt("topic", "預防走失"); b.act("fnext"); b.act("fskip"); b.opt("ltc", "none"); b.act("fnext"); b.act("fskip"); b.opt("dx", "suspect"); b.act("fnext");
  const tiles = () => [...b.d.querySelectorAll('#form-card [data-fopt="elder"]')];
  ok("規則 5：題目「長輩是哪一種身分？」，4 個選項：65 歲以上／原住民，55 歲以上／領有身心障礙證明／都不是", b.title() === T.elder && tiles().map((t) => text(t.querySelector(".otile-t"))).join("|") === "65 歲以上|原住民，55 歲以上|領有身心障礙證明|都不是");
  ok("規則 5：複選題：方塊是 aria-pressed，有「可以複選。」，沒選前「下一題」停用", tiles().every((t) => t.hasAttribute("aria-pressed") && !t.hasAttribute("aria-checked")) && text(b.$("form-card")).includes("可以複選。") && b.d.querySelector('[data-act="fnext"]').disabled === true);
  b.opt("elder", "age65"); b.opt("elder", "cert");
  ok("規則 5：可同時選 65 歲以上與身障證明", b.onVals("elder").join() === "age65,cert");
  b.opt("elder", "none");
  ok("規則 5：選「都不是」會取消其他身分", b.onVals("elder").join() === "none");
  b.opt("elder", "indigenous");
  ok("規則 5：再選其他身分會取消「都不是」", b.onVals("elder").join() === "indigenous");
  b.opt("elder", "indigenous");
  ok("規則 5：再按一次可取消選擇", b.onVals("elder").length === 0 && b.d.querySelector('[data-act="fnext"]').disabled === true);
  b.opt("elder", "age65"); b.act("fnext");
  ok("規則 5：答完進列表，摘要列有「長輩 65 歲以上」", b.view() === "list-view" && b.sumItems().includes("長輩 65 歲以上"), b.sumItems().join("・"));

  // 判斷：身障輔具補助、身心障礙證明、長照卡提醒。topic 取輔具、經濟補助、白天，讓三張卡和長照卡都在
  const T3 = ["輔具與居家改善", "經濟補助", "白天有人照顧"];
  const go = (elder, extra = {}) => run({ topics: T3, ltc: "none", day: "none", dx: "suspect", elder, ...extra });
  const cert = go(["cert"]);
  ok("規則 5：選身障證明：身心障礙者輔具費用補助標「可能適合」，並照寫設籍與居住 183 日條件（臺北）", !!q(cert, "aids_disability", ".flag--maybe") && text(q(cert, "aids_disability", ".cond")).includes("設籍臺北市") && text(q(cert, "aids_disability", ".cond")).includes("183 日"), text(q(cert, "aids_disability", ".cond")));
  ok("規則 5：選身障證明：身心障礙證明與補助的卡改寫「已有證明，這一步可略過；補助另申請」", text(q(cert, "disability_cert", ".cond")) === "已有證明，這一步可略過；補助另申請。", text(q(cert, "disability_cert", ".cond")));
  ok("規則 5：選身障證明：不出現「都不是」的長照提醒", !cert.d.querySelector("#ltc-bundle [data-elder='none']"));
  const ntc = go(["cert"], { city: "newtaipei" });
  ok("規則 5：新北市選身障證明：輔具補助標「可能適合」，條件寫「新北市身心障礙證明」", ntc.state().city === "newtaipei" && !!q(ntc, "aids_disability", ".flag--maybe") && text(q(ntc, "aids_disability", ".cond")).includes("新北市身心障礙證明"), text(q(ntc, "aids_disability", ".cond")));
  const age = go(["age65"]);
  ok("規則 5：只選 65 歲以上：輔具補助不標可能適合，卡片寫「需先有身心障礙證明」，證明那張卡沒有改寫", !q(age, "aids_disability", ".flag--maybe") && text(q(age, "aids_disability", ".cond")) === "需先有身心障礙證明。" && !q(age, "disability_cert", ".cond"), text(q(age, "aids_disability", ".cond")));
  const nope = go(["none"]);
  const note = nope.d.querySelector("#ltc-bundle [data-elder='none']");
  ok("規則 5：選「都不是」：長照卡上出現提醒，寫確診失智症後可能符合、急性後期整合照護（PAC）不分年齡", !!note && text(note).includes("確診失智症後就可能符合") && text(note).includes("急性後期整合照護（PAC）") && text(note).includes("不分年齡"), text(note));
  ok("規則 5：選「都不是」：輔具補助寫「需先有身心障礙證明」，不標可能適合", text(q(nope, "aids_disability", ".cond")) === "需先有身心障礙證明。" && !q(nope, "aids_disability", ".flag--maybe"));
  ok("規則 5：選 65 歲以上：沒有「都不是」的提醒", !age.d.querySelector("#ltc-bundle [data-elder='none']"));
  ok("規則 5：不論選哪種身分，6 項長照服務都沒有被歸成不能用或可能適合（歸類不變）", [cert, age, nope].every((x) => x.d.querySelectorAll("#ltc-bundle .flag, #ltc-bundle .blocked").length === 0));
  const skipE = go(undefined);
  ok("規則 5：身分題跳過：輔具補助與證明卡都沒有新增文字、沒有提醒", !q(skipE, "aids_disability", ".cond") && !q(skipE, "disability_cert", ".cond") && !skipE.d.querySelector("[data-elder]"));

  // 改了確診答案、身分題不再問時，先前的身分答案不能繼續影響結果
  const c = go(["cert"]);
  ok("規則 5：（前置）答「懷疑」＋身障證明時，輔具補助有標示", !!q(c, "aids_disability", ".flag--maybe"));
  c.edit("dx"); c.opt("dx", "confirmed"); c.editDone();
  ok("規則 5：回頭把確診改成「已確診」：身分題不再問，先前選的身障證明不再影響結果，摘要也沒有身分", c.view() === "list-view" && !q(c, "aids_disability", ".flag--maybe") && !q(c, "aids_disability", ".cond") && !q(c, "disability_cert", ".cond") && !c.sumItems().some((s) => s.startsWith("長輩")), c.sumItems().join("・"));
  c.edit("dx"); c.opt("dx", "suspect"); c.act("fnext");
  ok("規則 5：再改回「懷疑」：下一題又問身分，先前選的答案還在", c.view() === "form-view" && c.title() === T.elder && c.isOn("elder", "cert"), c.title());
}

// ===== 規則 6：居家服務不能用，說明加外看空窗期例外 =====
{
  const hp = run({ topics: ["白天有人照顧"], day: "helper" });
  const blk = q(hp, "home_care", ".blocked"), gap = q(hp, "home_care", ".blocked-gap");
  ok("規則 6：有外籍看護：居家服務卡仍寫「家中有外籍看護時，不能使用居家服務。」", text(blk) === "家中有外籍看護時，不能使用居家服務。");
  ok("規則 6：緊接著一句例外，列出五種空窗期並說視同沒聘、可以使用", !!gap && ["申請外籍看護期間", "行蹤不明", "轉換雇主", "期滿離境", "請假返鄉", "視同沒聘", "可以使用"].every((k) => text(gap).includes(k)), text(gap));
  ok("規則 6：例外那句只在居家服務卡出現一次，日照與家托沒有", hp.d.querySelectorAll(".blocked-gap").length === 1);
  const fam = run({ topics: ["白天有人照顧"], day: "family" });
  ok("規則 6：有家人在家時沒有例外那句", fam.d.querySelectorAll(".blocked-gap").length === 0);
  const nt = run({ topics: ["白天有人照顧"], city: "newtaipei", day: "helper" });
  ok("規則 6：新北市同樣有例外那句", nt.state().city === "newtaipei" && nt.d.querySelectorAll(".blocked-gap").length === 1);
}

// ===== 規則 7：長照評估題改成照顧者答得出來的問法 =====
{
  const BAN = ["長照等級", "等級", "2 級", "第 2 級", "CMS"];
  const b = boot(); b.start(); b.opt("topic", "預防走失"); b.act("fnext"); b.act("fskip");
  const screen = text(b.$("form-card"));
  ok("規則 7：題目是「有沒有照管專員到家裡評估過？」，三個選項：有，評估過了／還沒有／不確定", b.title() === T.ltc && ["有，評估過了", "還沒有", "不確定"].every((s, i) => text(b.d.querySelectorAll('#form-card [data-fopt="ltc"]')[i].querySelector(".otile-t")) === s));
  ok("規則 7：整個畫面（段落名稱、題目、選項、事實句、用途）沒有「長照等級」「等級」「2 級」「CMS」", BAN.every((w) => !screen.includes(w)), screen);
  ok("規則 7：選項的值沒變：have／none／unsure（判斷規則沿用）", ["have", "none", "unsure"].every((v) => !!b.optEl("ltc", v)));
  // 所有題目的畫面和摘要列都不出現
  const path = boot(); path.start();
  const seen = [];
  for (let g = 0; g < 12 && path.view() === "form-view"; g++) {
    seen.push(text(path.$("form-card")));
    const k = Object.entries(T).find(([, v]) => v === path.title())?.[0];
    if (k === "topic") { ALL_TOPICS.forEach((x) => path.opt("topic", x)); path.act("fnext"); }
    else if (k === "district" || k === "place") path.act("fskip");
    else if (k === "elder") { path.opt("elder", "age65"); path.act("fnext"); }
    else if (k === "aid") { path.opt("aid", "yes"); path.act("fnext"); }
    else { path.opt(k, { life: "some", ltc: "none", day: "family", dx: "suspect" }[k]); path.act("fnext"); }
  }
  seen.push(text(path.$("summary")));
  ok("規則 7：走完所有題目（含長輩身分、津貼），表單畫面與答案摘要都沒有「長照等級」「2 級」「CMS」", seen.length >= 8 && seen.every((s) => !["長照等級", "2 級", "CMS"].some((w) => s.includes(w))), seen.map((s) => s.length).join());
  ok("規則 7：摘要列的長照評估用語是「還沒有照管專員評估」", path.sumItems().includes("還沒有照管專員評估"), path.sumItems().join("・"));
  // 判斷規則不變：下一步照舊
  const nx = (v) => { const x = run({ topics: ["白天有人照顧"], ltc: v }); return text(x.d.querySelector("#ltc-bundle .next-step")); };
  ok("規則 7：答案對下一步的影響不變：還沒有→線上提出申請；不確定→查詢申辦進度；有→聯絡你的個管師", nx("none").includes("線上提出申請") && nx("unsure").includes("查詢申辦進度") && nx("have").includes("聯絡你的個管師"));
}

finish();
