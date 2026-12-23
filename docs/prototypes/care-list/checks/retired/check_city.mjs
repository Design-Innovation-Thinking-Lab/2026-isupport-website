// 縣市功能（SHOW_CITY＝true）：預設臺北市、切換新北市後畫面、日照名單、申請網址、電話、行動計畫都跟著換
import { boot, bootT, fill, ok, finish, html, md, mdNT, ntRoster, outsideRoster, LTC_APPLY, LTC_PROGRESS } from "./lib.mjs";

const NT_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
const NT_PROGRESS = "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=124014";
const toNT = (b) => b.d.querySelector('#f-city input[value="newtaipei"]').click();
const toTP = (b) => b.d.querySelector('#f-city input[value="taipei"]').click();
const add = (b, ids) => ids.forEach((id) => b.toggle(id));
// 2026-11-08 起長照子卡和長照卡相同的申請方式不重複徽章，改看長照卡標題列的徽章
const tagOf = (b, id) => b.card(id).querySelector(".tag") || b.card(id).closest(".ltc-bundle").querySelector(".ltc-head .tag");
const planLines = (st) => [...st.el.querySelectorAll(".plan-lines > li")].map((li) => li.textContent.replace(/\s+/g, " ").trim());
const printPlan = (label, b) => { console.log("  【" + label + "】"); b.steps().forEach((s, i) => { console.log(`   第 ${i + 1} 步　${s.title}`); [...s.el.querySelectorAll("li")].forEach((li) => console.log("      " + li.textContent.replace(/\s+/g, " "))); }); };
const digits = (s) => s.replace(/\D/g, "");

// 1. 預設臺北市，縣市功能打開
{
  const b = boot();
  ok("縣市功能打開：一進來預設臺北市", b.state().city === "taipei");
  b.browse();
  ok("列表左側有「縣市」單選，臺北市打勾", b.checked("city").join() === "taipei" && b.d.querySelectorAll("#f-city input[type=radio]").length === 2 && b.$("f-city").hidden === false);
  ok("預設臺北市：申請方式徽章、行政區 12 區、日照名單都是臺北", tagOf(b, "home_care").textContent === "線上申請" && b.$("district").options.length === 13);
}

// 2. 切到新北市：列表畫面差異
{
  const b = boot(); b.browse(); toNT(b);
  const nt = (id) => b.SVCS.find((s) => s.id === id).city.newtaipei;
  ok("切到新北市：state.city＝newtaipei，仍列 16 項服務，沒有執行錯誤", b.state().city === "newtaipei" && b.ids().length === 16 && b.errors.length === 0, b.errors.join());
  ok("新北居家服務卡：申請方式徽章「線上申請」（和臺北相同，線上申請在前），說明欄寫「可以線上申請，也可以打 1966，或親洽區公所、衛生所、長照分站、醫院出院準備服務單位」，沒有憑證字樣", tagOf(b, "home_care").textContent === "線上申請" && nt("home_care").step1.includes("可以線上申請，也可以打 1966，或親洽區公所、衛生所、長照分站、醫院出院準備服務單位。") && !nt("home_care").step1.includes("憑證"));
  ok("切到新北市後，整頁文字（含收起的說明）沒有「憑證」", !b.pageText().includes("憑證"));
  ok("新北：愛的手鍊「線上申請」、外籍看護「現場或郵寄申請」、指紋「電話申請」", b.card("bracelet").querySelector(".tag").textContent === "線上申請" && b.card("foreign_carer").querySelector(".tag").textContent === "現場或郵寄申請" && b.card("fingerprint").querySelector(".tag").textContent === "電話申請");
  ok("新北：到宅醫療沒有申請方式徽章（官方頁面沒寫）", !b.card("home_medical").querySelector(".tag"));
  ok("新北衛星定位卡的說明改成新北的寫法，不再寫「補助」", b.card("gps").querySelector(".card-what").textContent === "新北市輔具資源中心可評估是否適用個人衛星定位器。");
  ok("新北特別照顧津貼、愛的手鍊、指紋、住宿、外籍看護的一句說明改用新北的寫法（沒有臺北專有的督導、0800、共照中心醫院、空床、衛生局）", ["special_allowance", "bracelet", "fingerprint", "residential", "foreign_carer"].every((id) => b.card(id).querySelector(".card-what").textContent === nt(id).what) && !b.card("special_allowance").textContent.includes("督導") && !b.card("bracelet").querySelector(".card-what").textContent.includes("0800") && !b.card("foreign_carer").querySelector(".card-what").textContent.includes("衛生局"));
  const open = (id) => b.card(id).querySelector(".facts");
  // 2026-11-08：長照卡裡的子卡改成四件事（我能不能申請、怎麼申請、要不要錢、具體多少錢）
  ok("新北居家服務的說明欄位：我能不能申請、怎麼申請、要不要錢、具體多少錢、到宅沐浴車、資料來源", [...open("home_care").querySelectorAll("dt")].map((x) => x.textContent).join("|") === "我能不能申請|怎麼申請|要不要錢|具體多少錢|到宅沐浴車|資料來源");
  ok("新北到宅醫療的說明欄位只有官方有寫的：長照等級、其他說明、資料來源（沒有怎麼申請、誰會聯絡你以外的空欄）", [...open("home_medical").querySelectorAll("dt")].map((x) => x.textContent).join("|") === "誰會聯絡你|其他說明|資料來源");
  ok("新北資料來源連到新北官方頁面（居家服務 → careyou.ntpc.gov.tw）", b.card("home_care").querySelector(".facts dd a").getAttribute("href") === "https://www.careyou.ntpc.gov.tw/w/agecare/service-ba");
  ok("新北衛星定位只有官方有寫的欄位（沒有「申請之後」）", ![...open("gps").querySelectorAll("dt")].some((x) => x.textContent === "申請之後"));
  ok("行政區下拉：全部行政區＋新北 29 區", b.$("district").options.length === 30 && b.$("district").options[1].textContent === "板橋區");
  toTP(b);
  ok("切回臺北市：徽章與行政區回來", tagOf(b, "home_care").textContent === "線上申請" && b.$("district").options.length === 13 && b.errors.length === 0);
}

// 3. 日照名單
{
  const b = boot(); b.browse(); toNT(b);
  const rows = b.DATA.dayCenters.newtaipei.rows;
  const key = (r) => [r.name, r.district, r.address, r.phone].join("|");
  ok("嵌入新北日照 133 筆，與資料檔逐筆相同（名稱、行政區、地址、電話）", rows.length === 133 && rows.map(key).sort().join("\n") === ntRoster.map(key).sort().join("\n"));
  ok("每筆只有四個欄位（名稱、行政區、地址、電話）", rows.every((r) => Object.keys(r).sort().join() === "address,district,name,phone"));
  ok("新北日照沒有 09 開頭號碼、沒有 @", rows.every((r) => !digits(r.phone).startsWith("09")) && !JSON.stringify(rows).includes("@") && !/(?<!\d)09\d{8}(?!\d)/.test(JSON.stringify(rows)));
  ok("名冊的行政區都在下拉清單裡", rows.every((r) => b.w.eval("DISTRICTS.newtaipei").includes(r.district)));
  b.choose("板橋區");
  const ban = ntRoster.filter((r) => r.district === "板橋區");
  const near = b.d.querySelector('.card[data-id="day_care"] .near summary');
  ok("選板橋區：日照卡顯示「這一區有 " + ban.length + " 家日照中心」", !!near && near.textContent === `這一區有 ${ban.length} 家日照中心`, near && near.textContent);
  const names = [...b.d.querySelectorAll(".near .center-name")].map((e) => e.textContent);
  ok("展開名單是新北板橋區的機構，地址都在板橋區，沒有臺北的機構", names.length === ban.length && names.every((x) => ban.some((r) => r.name === x)) && [...b.d.querySelectorAll(".near .centers li")].every((li) => li.textContent.includes("新北市板橋區")));
  const cite = b.d.querySelector(".near .cite");
  ok("新北日照來源：「衛福部長照ABC據點（政府資料開放平臺）」連到 data.gov.tw/dataset/88270", cite.querySelector("a").textContent === "衛福部長照ABC據點（政府資料開放平臺）" && cite.querySelector("a").getAttribute("href") === "https://data.gov.tw/dataset/88270" && cite.textContent.includes("實際使用哪一家，由個管師安排。"));
  b.choose("瑞芳區");
  ok("名冊沒有機構的區（瑞芳區）：寫「名冊裡這一區沒有日照中心」，不寫 0 家", b.d.querySelector(".near summary").textContent === "名冊裡這一區沒有日照中心" && b.d.querySelectorAll(".near .centers li").length === 0);
  b.choose("板橋區"); toTP(b);
  ok("切回臺北市：行政區清空，日照名單那一行消失（板橋區不在臺北）", b.$("district").value === "" && !b.d.querySelector(".near"));
  b.choose("大安區");
  ok("臺北日照來源：「臺北市政府社會局 老人日間照顧中心名冊（政府資料開放平臺）」連到 121283", b.d.querySelector(".near .cite a").textContent === "臺北市政府社會局 老人日間照顧中心名冊（政府資料開放平臺）" && b.d.querySelector(".near .cite a").getAttribute("href") === "https://data.gov.tw/dataset/121283");
  toNT(b);
  ok("再切到新北：臺北的行政區被清掉", b.$("district").value === "" && !b.d.querySelector(".near"));
}

// 4. 表單：居住地題（縣市與行政區兩個下拉放在同一題；縣市不再是第 1 題）
{
  const b = boot(); b.start();
  ok("表單第 1 題是分類題（縣市不再單獨一題），進度膠囊「1/5」（分類、日常生活、長照評估、居住地、確診）", b.title() === "現在最想解決什麼？" && b.prog() === "1/5" && !b.d.querySelector("#form-card .otile[value='newtaipei']"), b.prog());
  b.opt("topic", "白天有人照顧");
  ok("選了「白天有人照顧」：多一題白天照顧，共 6 題", b.prog() === "1/6", b.prog());
  b.act("fnext"); b.act("fskip"); b.act("fskip");
  ok("第 4 題是「白天家裡有沒有人？」，段落名稱「白天照顧」", b.title() === "白天家裡有沒有人？" && b.$("fsection").textContent === "白天照顧" && b.prog() === "4/6");
  b.act("fskip");
  const place = () => ({ title: b.title(), sec: b.$("fsection").textContent, prog: b.prog(), cities: [...b.d.querySelectorAll("#fq-city option")].map((o) => o.value).join(), nd: b.d.querySelectorAll("#fq-district option").length, v: b.$("fconfirm-v").textContent, k: b.d.querySelector(".fconfirm-k").textContent });
  const p0 = place();
  ok("第 5 題是居住地：題目「住在哪個縣市、哪一區？」、段落名稱「居住地」、進度 5/6", p0.title === "住在哪個縣市、哪一區？" && p0.sec === "居住地" && p0.prog === "5/6", JSON.stringify(p0));
  ok("兩個下拉並排：縣市（臺北市、新北市，預設臺北市）、行政區（臺北 12 區＋請選擇）；確認框「已選」＋大字「臺北市」", p0.cities === "taipei,newtaipei" && b.$("fq-city").value === "taipei" && p0.nd === 13 && p0.k === "已選" && p0.v === "臺北市" && b.$("fq-city").parentElement.parentElement === b.$("fq-district").parentElement.parentElement);
  ok("用途提示列：「用途：決定申請網址、電話與這一區的日照中心」", b.$("fimpact").textContent === "用途：決定申請網址、電話與這一區的日照中心");
  ok("縣市下拉有預設，沒選行政區也可以按「下一題」", b.d.querySelector('[data-act="fnext"]').disabled === false);
  b.selCity("newtaipei");
  ok("縣市選新北市：state.city 立刻是 newtaipei，行政區下拉換成新北 29 區，確認框大字「新北市」，目前可能適合的數字不變", b.state().city === "newtaipei" && b.d.querySelectorAll("#fq-district option").length === 30 && b.$("fconfirm-v").textContent === "新北市" && b.formN() === 4);
  b.sel("板橋區");
  ok("行政區選板橋區：確認框大字「新北市板橋區」", b.$("fconfirm-v").textContent === "新北市板橋區" && b.$("fq-city").value === "newtaipei");
  b.selCity("taipei");
  ok("縣市改回臺北市：不屬於臺北的板橋區被清掉，確認框回到「臺北市」", b.$("fq-district").value === "" && b.$("fconfirm-v").textContent === "臺北市");
  b.selCity("newtaipei"); b.sel("板橋區"); b.act("fnext"); b.act("fskip");
  ok("答完進列表：摘要最前面是「新北市」，接著分類與行政區，各有「修改」", b.view() === "list-view" && b.sumItems().join("・") === "新北市・白天有人照顧・板橋區" && b.$("district").value === "板橋區" && b.checked("city").join() === "newtaipei", b.sumItems().join("・"));
  const near = b.d.querySelector('.card[data-id="day_care"] .near summary');
  ok("日照卡直接是板橋區的新北日照名單", near && near.textContent === `這一區有 ${ntRoster.filter((r) => r.district === "板橋區").length} 家日照中心`);
  b.edit("city");
  ok("按「修改回答」重走到居住地題，下拉顯示新北市與板橋區", b.title() === "住在哪個縣市、哪一區？" && b.$("fq-city").value === "newtaipei" && b.$("fq-district").value === "板橋區");
  b.selCity("taipei"); b.editDone();
  ok("改回臺北市：行政區被清掉、摘要同步", b.state().city === "taipei" && b.sumItems()[0] === "臺北市" && !b.sumItems().includes("板橋區") && b.$("district").value === "", b.sumItems().join("・"));
}
{
  const b = boot(); b.start();
  b.opt("topic", "預防走失"); b.act("fnext"); b.act("fskip"); b.act("fskip");
  ok("沒有選白天有人照顧時，居住地題照樣會問（縣市決定申請網址），第 4 題，共 5 題", b.title() === "住在哪個縣市、哪一區？" && b.prog() === "4/5", b.prog());
  b.act("fnext"); b.act("fskip");
  ok("沒動縣市下拉就按「下一題」：預設臺北市，摘要仍顯示「臺北市」", b.state().city === "taipei" && b.view() === "list-view" && b.sumItems().join("・") === "臺北市・預防走失", b.sumItems().join("・"));
  const s = boot(); s.start();
  s.opt("topic", "預防走失"); s.act("fnext"); s.act("fskip"); s.act("fskip"); s.act("fskip"); s.act("fskip");
  ok("跳過居住地題：預設臺北市，摘要仍顯示「臺北市」", s.state().city === "taipei" && s.view() === "list-view" && s.sumItems().join("・") === "臺北市・預防走失", s.sumItems().join("・"));
  const c = boot(); c.start(); c.act("fresult");
  ok("什麼都沒答就看結果：預設臺北市，沒有摘要列", c.state().city === "taipei" && c.$("summary").hidden === true && c.n() === 16);
  const ln = boot(); fill(ln, { topics: ["白天有人照顧"], city: "newtaipei", district: "板橋區" });
  ok("用 fill 工具以下拉選新北市板橋區答完：摘要「新北市・白天有人照顧・板橋區」", ln.sumItems().join("・") === "新北市・白天有人照顧・板橋區", ln.sumItems().join("・"));
}

// 5. 右入口卡與按鈕
{
  const b = boot();
  const a = [...b.d.querySelectorAll("#apply-btns .apply-item")];
  ok("首頁右卡：臺北市線上申請、新北市線上申請，兩個按鈕旁都沒有註記，沒有「憑證」字樣", a.length === 2 && a[0].querySelector("a").getAttribute("href") === LTC_APPLY && a[1].querySelector("a").getAttribute("href") === NT_APPLY && a.every((x) => x.children.length === 1) && !b.$("entry-view").textContent.includes("憑證"));
}

// 6. 行動計畫：新北
{
  const mk = (ans, ids) => { const b = boot(); fill(b, { city: "newtaipei", ...ans }); add(b, ids); return b; };
  const b = mk({ topics: ["白天有人照顧", "經濟補助"], ltc: "none", day: "none", district: "板橋區", dx: "suspect" }, ["dementia_dx", "day_care", "family_care", "home_care", "special_allowance", "foreign_carer"]);
  printPlan("範例 1 住新北板橋區：白天有人照顧＋還沒有長照等級＋懷疑失智", b);
  const st = b.steps(), ltc = st.find((s) => s.key === "ltc"), ls = planLines(ltc);
  ok("步驟順序：先確認是否失智 → 長照申請 → 特別照顧津貼 → 外籍看護", st.map((s) => s.key).join() === "dx,ltc,onsite" && st[0].title === "先確認是否失智", st.map((s) => s.key).join());
  ok("第 2 步標題「提出一次長照申請：日間照顧、家庭托顧、居家服務」（依日照、家托、居家加入順序）", ltc.title === "提出一次長照申請：日間照顧、家庭托顧、居家服務", ltc.title);
  const idx = (k) => ls.findIndex((l) => l.startsWith(k));
  ok("新北長照申請步驟：線上申請在最前，電話 1966 與親洽在後（和臺北同一個順序）", idx("線上申請") === 0 && idx("電話") > idx("線上申請") && idx("親洽") > idx("電話"), ls.join(" / "));
  ok("線上申請用新北網址 Ac124014，這一步沒有「憑證」字樣", ltc.el.querySelector(`a[href="${NT_APPLY}"]`) && !ltc.text.includes("憑證") && !ltc.text.includes("ltc.health.gov.taipei"));
  ok("1966 可撥打，寫「前 5 分鐘免費」，沒有臺北的服務時間", ltc.el.querySelector('a[href="tel:1966"]') && ls[idx("電話")].includes("前 5 分鐘免費") && !ltc.text.includes("08:30-12:00、13:30-17:30"));
  ok("親洽寫區公所、衛生所、長照分站、醫院出院準備服務單位", ls[idx("親洽")] === "親洽：區公所、衛生所、長照分站，或醫院出院準備服務單位");
  ok("要準備：失智長輩要附一年內載明 CDR 分數的診斷證明", ls[idx("要準備")].includes("一年內由神經科或精神科專科醫師開立、載明 CDR 分數的診斷證明"));
  ok("時間只寫官方有的「雲端櫃檯寫處理期限 10 天」；沒有 24 小時、1 日內、電訪天數", ls[idx("時間")] === "時間：雲端櫃檯寫處理期限 10 天。" && !/24 小時|1 日內|天內/.test(ltc.text));
  ok("誰會聯絡你：照管專員到府評估；之後個管師、特約單位與你聯絡", ls[idx("誰會聯絡你")] === "誰會聯絡你：照管專員到府評估；之後個管師、特約單位與你聯絡。");
  ok("家庭托顧在新北不用先參訪：長照申請那步沒有另列「家庭托顧」電話", !ltc.text.includes("家庭托顧電話") && !ltc.text.includes("02-2893-0563"));
  ok("其餘服務依新北申請方式分組：特別照顧津貼（現場，向戶籍區公所）、外籍看護（現場或郵寄）", st.some((s) => s.key === "onsite" && s.title === "到現場或郵寄辦理：聘僱外籍看護" || s.title.startsWith("到現場")) && b.steps().filter((s) => s.key === "onsite").length === 1);
  const on = st.find((s) => s.key === "onsite");
  ok("現場那一步（兩項）：特別照顧津貼寫「戶籍所在地區公所」與要準備民表一、二、三；外籍看護寫板橋區英士路192號5樓與要準備的文件", on.el.querySelector('[data-id="special_allowance"]').textContent.includes("去哪裡：戶籍所在地區公所") && on.el.querySelector('[data-id="special_allowance"]').textContent.includes("特別照顧津貼申請表（民表一）") && on.el.querySelector('[data-id="foreign_carer"]').textContent.includes("新北市板橋區英士路192號5樓") && on.el.querySelector('[data-id="foreign_carer"]').textContent.includes("病症暨失能診斷證明書"));
  const sh = b.share();
  ok("傳給家人：文字含新北申請網址、1966、親洽、10 天、板橋區英士路192號5樓，不含臺北的網址，沒有「憑證」", !sh.includes("憑證") && sh.includes(NT_APPLY) && sh.includes("1966") && sh.includes("親洽") && sh.includes("雲端櫃檯寫處理期限 10 天") && sh.includes("新北市板橋區英士路192號5樓") && sh.startsWith("我整理了新北市的 6 項照顧服務") && !sh.includes("ltc.health.gov.taipei"));
  ok("傳給家人：新北的資料來源是新北官方頁面", sh.includes("https://www.careyou.ntpc.gov.tw/w/agecare/service-ba") && sh.includes("https://welfare.ntpc.gov.tw/viewService/show/22008?fromOpa=1"));

  // 答案：不確定、有
  const u = mk({ topics: ["白天有人照顧"], ltc: "unsure" }, ["home_care"]);
  ok("答「不確定」：多一行「查詢申辦進度」連到新北案件說明頁", u.steps()[0].el.querySelector(`a[href="${NT_PROGRESS}"]`) && planLines(u.steps()[0]).some((l) => l.startsWith("查詢申辦進度")));
  const h = mk({ topics: ["白天有人照顧"], ltc: "have" }, ["home_care", "day_care"]);
  ok("答「有長照等級」：改成「聯絡你的個管師，加入：…」，沒有新北申請網址、沒有 1966、沒有 10 天", h.steps()[0].title === "聯絡你的個管師，加入：居家服務、日間照顧、家庭托顧" && !h.steps()[0].text.includes(NT_APPLY) && !h.steps()[0].text.includes("1966") && !h.steps()[0].text.includes("10 天"));
  const n = mk({ topics: ["白天有人照顧"], ltc: "none" }, ["home_care"]);
  ok("答「還沒有」：長照卡底的下一步寫「線上提出申請」（和臺北相同，沒有憑證字樣），連結＝Ac124014", (() => { const e = n.d.querySelector("#ltc-bundle .ltc-foot .next-step"); return e && e.textContent === "下一步　線上提出申請" && e.querySelector("a").getAttribute("href") === NT_APPLY; })(), (n.d.querySelector("#ltc-bundle .ltc-foot .next-step") || {}).textContent);
  const un = mk({ topics: ["白天有人照顧"], ltc: "unsure" }, []);
  ok("答「不確定」：長照卡底的下一步連到新北案件說明頁", un.d.querySelector("#ltc-bundle .ltc-foot .next-step a").getAttribute("href") === NT_PROGRESS);

  // 長照輔具在新北要再向輔具中心申請
  const a = mk({ topics: ["輔具與居家改善"], ltc: "none" }, ["aids_ltc", "aids_disability"]);
  const al = planLines(a.steps()[0]);
  ok("新北長照輔具：長照申請那步另列「長照輔具與居家無障礙改善」要再向輔具資源中心申請、要準備、電話", al.some((l) => l.startsWith("長照輔具與居家無障礙改善：先取得長照需要等級 2 級以上（長照申請時服務種類選「輔具服務」「居家無障礙環境改善」），再向新北市輔具資源中心申請")) && al.some((l) => l.startsWith("長照輔具與居家無障礙改善要準備：")) && al.some((l) => l.startsWith("長照輔具與居家無障礙改善電話：撥打 (02)8286-7045 轉總機 9")));  // 2026-11-08 起辦理步驟的電話寫成「撥打 …」

  // 切換縣市，計畫跟著換
  const s = boot(); s.browse(); add(s, ["home_care", "bracelet"]);
  // 2026-11-08 起辦理步驟不顯示網址文字，網址在連結的 href；這裡把 href 一起算進去
  const planText = (x) => x.text + "\n" + [...x.el.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).join("\n");
  const tp = s.steps().map(planText).join("\n");
  toNT(s);
  const ntp = s.steps().map(planText).join("\n");
  ok("待辦不動，切換縣市後行動計畫跟著換：臺北是 ltc.health.gov.taipei＋24 小時，新北是 Ac124014＋10 天", tp.includes(LTC_APPLY) && tp.includes("24 小時內來電") && ntp.includes(NT_APPLY) && ntp.includes("10 天") && !ntp.includes("24 小時") && !ntp.includes(LTC_APPLY));
  ok("愛的手鍊在新北是線上辦理（Ac110012）並寫郵寄地址，不再是臺北的老人福利推動聯盟", ntp.includes("https://service.ntpc.gov.tw/eservice/Ac110012.action") && ntp.includes("新北市板橋區中山路一段161號1樓") && !ntp.includes("老人福利推動聯盟"));
  toTP(s);
  ok("再切回臺北：計畫回到臺北內容", s.steps().map(planText).join("\n") === tp);
}

// 7. 單項服務不重複名稱
{
  const b = boot(); b.browse(); add(b, ["fingerprint"]);
  const st = b.steps()[0];
  ok("電話那組只有 1 項：標題有名稱，內文直接列各行，不再有區塊小標", st.title === "打電話辦理：預防走失：指紋捺印" && !st.el.querySelector(".plan-blocks") && st.el.querySelectorAll(".plan-lines > li").length >= 3 && st.text.split("預防走失：指紋捺印").length === 2, st.text);
  add(b, ["gps", "bracelet"]);
  const two = b.steps().find((s) => s.key === "onsite");
  ok("同一組有 2 項以上時才分區塊，每區塊標服務名稱", two.el.querySelectorAll(".plan-blocks > li").length === 2 && two.el.querySelector(".plan-lines") === null);
  const t = b.share();
  ok("傳給家人：單項那組沒有重複名稱（標題之後直接列各行）", t.includes("第 1 步　打電話辦理：預防走失：指紋捺印\n・怎麼辦理：") );
}

// 8. 新北資料來源核對：網址、電話都出現在新北檔
{
  const b = boot(); const { SVCS } = b;
  const ntObj = JSON.stringify({ city: b.w.eval("CITY.newtaipei"), svc: SVCS.map((s) => s.city.newtaipei) });
  const urls = [...new Set([...ntObj.matchAll(/https?:\/\/[^\s"'<>）」，；、\\]+/g)].map((m) => m[0]))];
  const viaFile = (u) => /^https:\/\/service\.ntpc\.gov\.tw\/eservice\/(Ac\d+\.action)$/.test(u) && mdNT.includes(u.split("/").pop());
  const miss = urls.filter((u) => !mdNT.includes(u) && !viaFile(u));
  ok("新北資料裡的每個網址（共 " + urls.length + " 個）都出現在新北檔（Ac 開頭的申辦頁以檔名出現）", miss.length === 0, miss.join(" "));
  ok("長照申請網址 Ac124014 與案件說明頁 CaseData 124014 完整出現在新北檔", mdNT.includes(NT_APPLY) && mdNT.includes(NT_PROGRESS));
  const phoneStrs = [];
  SVCS.forEach((s) => (s.city.newtaipei.phones || []).forEach((p) => phoneStrs.push(p.n)));
  const bad = [...new Set(phoneStrs)].filter((n) => !mdNT.includes(n));
  ok("新北每支電話（共 " + new Set(phoneStrs).size + " 支）的寫法都逐字出現在新北檔", bad.length === 0, bad.join(" | "));
  const loose = [...new Set([...ntObj.matchAll(/\(0\d\)[\d-]+|0\d{1,2}-\d{3,4}-?\d{3,4}|\(0\d\)\d{3}-\d{4}/g)].map((m) => m[0]))].filter((p) => !digits(mdNT).includes(digits(p)));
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
