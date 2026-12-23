// 服務列表、勾選式篩選、行政區、待辦、資料正確性
import fs from "node:fs";
import { bootT as boot, ok, finish, html, md, mdNT, json, jd, outsideRoster, TOPICS, root } from "./lib.mjs";

const inList = (b) => { b.browse(); return b; };

// 1. 服務列表
{
  const b = inList(boot()); const { d, $, ids, n, SVCS, errors } = b;
  ok("第一次打開看全部服務，列出全部 " + SVCS.length + " 項，數量與列表一致，寫「共 N 項服務」", ids().length === SVCS.length && n() === SVCS.length && $("count").textContent === `共 ${SVCS.length} 項服務`, $("count").textContent);
  const c = b.card("home_care");
  const lb = d.getElementById("ltc-bundle");
  ok("居家服務在長照卡裡：白話名稱、一句做什麼；徽章「線上申請」與「加入待辦：申請長照」在長照卡上各一個，子卡沒有加入待辦按鈕（2026-11-08 起子卡有「算我家要付多少」）", lb.contains(c) && c.querySelector("h3").textContent.includes("居家服務") && c.querySelector(".card-what").textContent.length > 5 && !c.querySelector(".tag") && !c.querySelector('button[data-act="toggle"], button[data-act="toggle-ltc"]') && lb.querySelector(".ltc-head .tag").textContent === "線上申請" && lb.querySelector('[data-act="toggle-ltc"]').textContent === "加入待辦：申請長照");
  // 2026-11-08：長照卡裡的子卡改成「看資格、申請方式與費用」（四件事），其他服務卡仍是「查看說明」
  // 2026-11-08 再改：長照子卡是三層，第一層「看資格、申請方式與費用」裡還有第三層「看細節」
  ok("說明展開鈕叫「查看說明」（長照卡裡的子卡是「看資格、申請方式與費用」，裡面再有「看細節」），預設收合", [...d.querySelectorAll("#cards details.fold > summary")].every((x) => ["查看說明", "看資格、申請方式與費用", "看細節"].includes(x.textContent.trim()) || x.textContent.includes("日照中心")) && [...d.querySelectorAll("#cards > .card details.fold > summary")].every((x) => x.textContent.trim() === "查看說明") && [...d.querySelectorAll("#cards details")].every((x) => !x.open));
  const dl = [...c.querySelectorAll(".facts dt")].map((x) => x.textContent);
  ok("居家服務（長照子卡）說明欄位名：我能不能申請／怎麼申請／要不要錢／具體多少錢／到宅沐浴車／資料來源", dl.join("|") === "我能不能申請|怎麼申請|要不要錢|具體多少錢|到宅沐浴車|資料來源", dl.join("|"));
  const dl2 = [...b.card("bracelet").querySelectorAll(".facts dt")].map((x) => x.textContent);
  ok("說明欄位名（非長照服務，以愛的手鍊為例）：怎麼申請／長照等級／誰會聯絡你／申請之後／其他說明／資料來源", dl2.join("|") === "怎麼申請|長照等級|誰會聯絡你|申請之後|其他說明|資料來源", dl2.join("|"));
  ok("徽章三種寫法：線上申請／電話申請／現場或郵寄申請", ["online", "phone", "onsite"].length === 3 && b.card("family_care").querySelector(".tag").textContent === "電話申請" && b.card("bracelet").querySelector(".tag").textContent === "現場或郵寄申請");
  ok("沒有「待確認」「未確認」", !d.body.textContent.includes("待確認") && !d.body.textContent.includes("未確認"));
  ok("到宅醫療沒有申請方式徽章（原文沒寫就不顯示）", !b.card("home_medical").querySelector(".tag"));
  const whats = SVCS.flatMap((s) => [[s.id, s.what], [s.id + "/新北", s.city.newtaipei.what], [s.id + "/臺北", s.city.taipei.what]]).filter(([, w]) => w);
  ok("每張卡的說明句（全國、臺北、新北各寫法）都在 40 字內", whats.every(([, w]) => Array.from(w).length <= 40), whats.filter(([, w]) => Array.from(w).length > 40).map(([i]) => i).join());
  ok("沒有執行錯誤", errors.length === 0, errors.join("/"));
}

// 2. 勾選式篩選：單選、複選、組合
{
  const b = inList(boot()); const { d, $, ids, n, SVCS } = b;
  const first = (s) => s.city.taipei.first;
  // 2026-11-08 起「申請方式」篩選看所有可用管道：主要管道＋ CHAN_ALSO 表列的其他管道
  const ALSO = Function("return " + html.match(/const CHAN_ALSO = (\{[\s\S]*?\n\});/)[1])().taipei;
  const chans = (s) => first(s) ? [first(s), ...(ALSO[s.id] || [])] : [];
  const tagsOf = (c) => [...(c.querySelector(".tag") ? c : c.closest(".ltc-bundle").querySelector(".ltc-head")).querySelectorAll(".tag")].map((x) => x.textContent);
  const exp = (fn) => SVCS.filter(fn).map((s) => s.id).sort().join(",");
  const got = () => ids().sort().join(",");

  ok("篩選區三組勾選清單：照顧需求、申請方式、長照等級（都是 checkbox），行政區是下拉",
    [...d.querySelectorAll("#filters fieldset:not([hidden]) > legend")].map((x) => x.textContent).join("|") === "照顧需求|申請方式|長照等級|行政區" &&
    ["topic", "chan", "ltc"].every((g) => [...d.querySelectorAll(`#f-${g} input`)].every((i) => i.type === "checkbox")) && $("district").tagName === "SELECT");
  ok("一開始什麼都沒勾", ["topic", "chan", "ltc"].every((g) => b.checked(g).length === 0));

  b.tick("topic", "預防走失");
  ok("照顧需求＝預防走失（單選）：只剩 3 項，該框打勾", got() === exp((s) => s.topic === "預防走失") && n() === 3 && b.box("topic", "預防走失").checked, got());
  b.tick("topic", "白天有人照顧");
  ok("再勾白天有人照顧（複選）：取聯集，3＋4＝7 項", got() === exp((s) => ["預防走失", "白天有人照顧"].includes(s.topic)) && n() === 7 && b.checked("topic").length === 2, got());
  b.tick("topic", "預防走失");
  ok("取消預防走失：剩白天有人照顧 4 項", got() === exp((s) => s.topic === "白天有人照顧") && n() === 4, got());
  b.tick("topic", "白天有人照顧");
  ok("全部取消＝不篩選，回到全部", n() === SVCS.length);

  b.tick("chan", "online");
  ok("申請方式＝線上申請：列出可以線上辦的服務，每張卡的徽章有「線上申請」或「也可線上」", ids().length > 0 && got() === exp((s) => chans(s).includes("online")) && [...d.querySelectorAll("#cards .card")].every((c) => tagsOf(c).some((x) => x === "線上申請" || x === "也可線上")), got());
  b.tick("chan", "online"); b.tick("chan", "phone");
  ok("申請方式＝電話申請：主要或也可打電話的都列出", got() === exp((s) => chans(s).includes("phone")) && n() === exp((s) => chans(s).includes("phone")).split(",").length, got());
  b.tick("chan", "phone"); b.tick("chan", "onsite");
  ok("申請方式＝現場或郵寄：主要或也可到現場的都列出", got() === exp((s) => chans(s).includes("onsite")), got());
  b.tick("chan", "phone");
  ok("申請方式複選：現場或郵寄＋電話申請＝聯集", got() === exp((s) => chans(s).some((k) => ["onsite", "phone"].includes(k))) && b.checked("chan").join() === "phone,onsite", got());
  b.tick("chan", "phone"); b.tick("chan", "onsite");

  b.tick("ltc", "yes");
  ok("長照等級＝需要長照等級：只含 ltc 為 true 的 6 項", got() === exp((s) => s.ltc === true) && n() === 6, got());
  b.tick("ltc", "yes"); b.tick("ltc", "no");
  ok("長照等級＝不需要：只含 ltc 為 false 的服務，原文沒寫的（住宿、到宅醫療）不在內", got() === exp((s) => s.ltc === false) && !ids().includes("residential") && !ids().includes("home_medical"), got());
  b.tick("ltc", "yes");
  ok("兩個都勾＝需要或不需要，原文沒寫的仍不在內", got() === exp((s) => s.ltc !== null) && n() === 14, got());
  b.tick("ltc", "yes"); b.tick("ltc", "no");

  // 組合
  b.tick("topic", "預防走失"); b.tick("chan", "onsite");
  ok("組合：預防走失＋現場郵寄＝愛的手鍊、衛星定位", got() === "bracelet,gps" && n() === 2, got());
  b.tick("ltc", "yes");
  ok("組合：再加「需要長照等級」＝沒有結果，出現提示與清除篩選", n() === 0 && !!$("empty") && $("empty").textContent.includes("沒有符合的服務。請減少一個篩選條件。") && !!$("empty").querySelector('[data-act="clear"]'));
  $("empty").querySelector('[data-act="clear"]').click();
  ok("按清除篩選回到全部，所有框都取消", n() === SVCS.length && ["topic", "chan", "ltc"].every((g) => b.checked(g).length === 0));
  b.tick("topic", "經濟補助"); b.tick("ltc", "no");
  ok("組合：經濟補助＋不需要長照＝身障證明、特照津貼", got() === "disability_cert,special_allowance", got());
  b.tick("topic", "經濟補助"); b.tick("ltc", "no");
  b.tick("chan", "online"); b.tick("ltc", "yes");
  ok("組合：線上＋需要長照＝居家、日照、喘息、長照輔具、交通", got() === exp((s) => first(s) === "online" && s.ltc === true) && n() === 5, got());
  b.tick("chan", "online"); b.tick("ltc", "yes");
  b.tick("topic", "白天有人照顧"); b.tick("topic", "出門就醫"); b.tick("chan", "online");
  ok("組合：兩個分類複選再加線上＝同組取聯集、不同組取交集", got() === exp((s) => ["白天有人照顧", "出門就醫"].includes(s.topic) && first(s) === "online") && n() === 3, got());
  const sum = TOPICS.map((t) => SVCS.filter((s) => s.topic === t).length);
  ok("每個分類至少一項，合計等於全部", sum.every((x) => x > 0) && sum.reduce((a, c) => a + c) === SVCS.length, sum.join(","));
  ok("每個 topic 屬於指定分類", SVCS.every((s) => TOPICS.includes(s.topic)));
}

// 3. 行政區
{
  const b = inList(boot()); const { d, $, choose, DATA, n } = b;
  const rows = DATA.dayCenters.taipei.rows;
  ok("行政區下拉第一項是「全部行政區」，共 12 區", $("district").options[0].textContent === "全部行政區" && $("district").options.length === 13);
  ok("沒選行政區：日照卡沒有日照中心那一行", !d.querySelector(".near"));
  choose("大安區");
  const dean = rows.filter((c) => c.district === "大安區");
  const near = d.querySelector('.card[data-id="day_care"] .near summary');
  ok("選大安區：日照卡顯示「這一區有 " + dean.length + " 家日照中心」", !!near && near.textContent === `這一區有 ${dean.length} 家日照中心`, near && near.textContent);
  const names = [...d.querySelectorAll(".near .center-name")].map((e) => e.textContent);
  ok("展開名單只列大安區，筆數正確", names.length === dean.length && names.every((x) => dean.some((c) => c.name === x)));
  ok("名單地址都在大安區", [...d.querySelectorAll(".near .centers li")].every((li) => li.textContent.includes("大安區")));
  ok("其他服務沒有這一行（整頁只有 1 處）", d.querySelectorAll(".near").length === 1 && !d.querySelector('.card[data-id="home_care"] .near'));
  choose("信義區");
  ok("換信義區：2 家", d.querySelector(".near summary").textContent === "這一區有 2 家日照中心" && d.querySelectorAll(".near .centers li").length === 2);
  ok("行政區不會減少服務數量", n() === 16);
  b.tick("topic", "預防走失");
  ok("日照卡被篩掉時整頁沒有日照那一行", !d.querySelector(".near"));
  b.tick("topic", "預防走失");
  choose("");
  ok("改回全部行政區，那一行消失", !d.querySelector(".near"));
  const src = (choose("士林區"), d.querySelector(".near .cite"));
  ok("來源小字、連結與「由個管師安排」", src.textContent.includes("下載日 2026-11-07") && src.textContent.includes("實際使用哪一家，由個管師安排。") && src.querySelector("a").getAttribute("href") === "https://data.gov.tw/dataset/121283");
}

// 4. 待辦、傳給家人（沒有手動狀態）。2026-11-08 起長照服務整組加入，待辦裡算一項「申請長照」
{
  const b = inList(boot()); const { d, $, toggle, listIds, check, errors } = b;
  ok("待辦一開始是空的：標題「我的待辦（0 項）」，空狀態「尚未加入任何服務。在服務卡或長照卡按「加入待辦」。」", $("t-list").textContent === "我的待辦（0 項）" && $("list-empty").textContent === "尚未加入任何服務。在服務卡或長照卡按「加入待辦」。" && $("jump-n").textContent === "0");
  toggle("special_allowance"); b.toggleLtc();
  ok("加入津貼與長照卡：待辦 2 項（長照算一項），長照底下列 6 項服務", listIds().join(",") === "special_allowance,home_care,day_care,family_care,respite,aids_ltc,transport" && $("jump-n").textContent === "2" && $("t-list").textContent === "我的待辦（2 項）", listIds().join(","));
  ok("待辦的長照項目叫「申請長照」，只有一個「移除」", d.querySelector("#list-items .li-item--ltc h3").textContent.startsWith("申請長照") && d.querySelectorAll('#list-items .li-item--ltc [data-act="toggle-ltc"]').length === 1);
  const c = b.card("special_allowance");
  ok("加入後津貼卡顯示「已加入」，另有「移除」", c.querySelector(".added").textContent === "已加入" && c.querySelector('[data-act="toggle"]').textContent.trim() === "移除");
  ok("加入後長照卡顯示「已加入」，另有「移除」", d.querySelector("#ltc-bundle .added").textContent === "已加入" && d.querySelector('#ltc-bundle [data-act="toggle-ltc"]').textContent.trim() === "移除");
  ok("待辦沒有「已整理」「已表達想申請」「已正式送件」，也沒有狀態勾選框", !/已整理|已表達想申請|已正式送件|本頁只能整理/.test($("mylist").textContent) && !d.querySelector("#mylist input[data-k], #mylist .st"));
  // 比較已拿掉（研究者 2026-11-08）：待辦沒有「加入比較」勾選、比較按鈕、提示與比較表
  ok("待辦沒有比較：沒有「加入比較」勾選、比較按鈕、提示與比較表", !d.querySelector('[data-act="do-cmp"], input[data-chg="cmp"], .cmp-check, #cmp-table') && !/比較/.test($("mylist").textContent));
  ok("分享按鈕在辦理步驟底下（沒有系統分享時叫「複製內容給家人」）", $("plan").parentElement.querySelector('[data-act="share"]').textContent === "複製內容給家人");
  const txt = b.share();
  ok("傳給家人的文字有每項的名稱與來源網址", ["home_care", "respite", "special_allowance"].every((id) => {
    const s = b.SVCS.find((x) => x.id === id);
    return txt.includes(s.name) && txt.includes("資料來源") && txt.includes(s.city.taipei.src);
  }));
  ok("傳給家人的文字含線上網址與電話 1966", txt.includes("https://ltc.health.gov.taipei/tplcPublic/front/applyNormal") && txt.includes("1966"));
  ok("傳給家人的文字沒有「待確認」「未確認」", !txt.includes("待確認") && !txt.includes("未確認"));
  // 移除：從待辦按長照的「移除」，整組清掉
  d.querySelector('#list-items .li-item--ltc [data-act="toggle-ltc"]').click();
  ok("從待辦移除長照：只剩津貼，長照卡回到「加入待辦：申請長照」", listIds().join(",") === "special_allowance" && $("t-list").textContent === "我的待辦（1 項）" && d.querySelector('#ltc-bundle [data-act="toggle-ltc"]').textContent === "加入待辦：申請長照");
  ok("傳給家人的文字框收起，重按後不含長照服務", (() => { const x = b.share(); return !x.includes("提出一次長照申請") && !x.includes("・居家服務：") && x.includes("1 項照顧服務"); })());
  ok("沒有執行錯誤", errors.length === 0, errors.join("/"));
}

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
  const src = md + json + mdNT + fs.readFileSync(root + "/docs/雙北長照線上申請表_分析_2026-11-07.md", "utf8") + fs.readFileSync(root + "/docs/長照服務細項_白話介紹與試算_草稿_2026-11-08.md", "utf8");
  const urls = [...new Set([...html.matchAll(/https?:\/\/[^\s"'<>）」，；、]+/g)].map((m) => m[0]))].filter((u) => !/fonts\.(googleapis|gstatic)\.com|^https?:\/\/$/.test(u));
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
  const outside = outsideRoster();
  const hit = ban.filter((x) => outside.includes(x));
  const inData = ["核定", "登記", "主管機關", "爰", "而非", "不僅"].filter((x) => blob.includes(x));
  ok("禁用詞為 0（名冊以外的文字；名冊資料另查）", hit.length === 0 && inData.length === 0, hit.concat(inData).join(","));
  ok("名冊中含「台北市」的機構名稱為法定全名", rows.filter((c) => c.name.includes("台北市")).every((c) => /台北市(立心|私立)/.test(c.name)), String(rows.filter((c) => c.name.includes("台北市")).length));
  ok("沒有「不是…而是」句型", !/不是[^。\n]{0,30}而是/.test(html));
  ok("沒有 B 走法殘留（分頁、一次確認）", !/一次確認|tab-B|view-B|role="tab"/.test(html));
  ok("「個案管理員」已統一成「個管師」", !outside.includes("個案管理員"));
}
finish();
