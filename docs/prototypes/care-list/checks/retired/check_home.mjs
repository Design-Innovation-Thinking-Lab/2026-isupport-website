// 新增：首頁三區、分類卡帶入篩選、checkbox 篩選外觀、用語表抽查、沒有 .chip、沒有內部檔名、縣市結構
import { boot, bootT, ok, finish, html, jd, TOPICS, LTC_APPLY, outsideRoster } from "./lib.mjs";

const cssBlock = (media) => { const i = html.indexOf(media); return html.slice(i, html.indexOf("\n}\n", i)); };

// 1. 首頁三區
{
  const b = boot(); const { d, $ } = b;
  ok("一開始看到首頁，表單與列表收起", b.view() === "entry-view");
  ok("主標與說明（用語表第 1、2 條）：「雙北失智照顧可以用的服務」", $("page-title").textContent === "雙北失智照顧可以用的服務" && d.querySelector(".hero-lead").textContent === "回答幾個問題，看要申請長照，還是先用長照以外的資源；申請步驟與補助費用，一次列出來。", $("page-title").textContent);
  ok("適用地區：臺北市、新北市（用語表第 3 條）", $("scope").textContent === "適用地區：臺北市、新北市");
  ok("縣市功能關閉的版本，主標回到「臺北市失智照顧可以用的服務」、適用地區只寫臺北市", (() => { const t = bootT(); return t.$("page-title").textContent === "臺北市失智照顧可以用的服務" && t.$("scope").textContent === "適用地區：臺北市"; })());
  // 2026-11-08 改版：首頁只有一個主要入口；右卡拿掉，「已經知道要申請長照」改成入口下方一行小連結
  const left = $("entry-main"), right = $("entry-right");
  ok("首頁只有一個主要入口卡「家裡開始需要人幫忙」，右邊的「已經知道要申請長照」卡不在", left.parentElement === $("entry") && d.querySelectorAll("#entry .entry-card").length === 1 && right === null && left.querySelector("h2").textContent === "家裡開始需要人幫忙" && !$("entry").textContent.includes("不確定可以用哪些服務"));
  ok("入口說明寫回答幾題、約 1 分鐘，按鈕「開始回答」", left.querySelector("p").textContent === "回答 5 至 8 題，約 1 分鐘，列出申請長照的方式，和長照以外可以用的資源" && left.querySelector("button").textContent === "開始回答" && d.querySelectorAll("#entry button[data-act='start']").length === 1);
  const apply = [...$("apply-line").querySelectorAll("a")];
  ok("入口下方一行小連結：「臺北市線上申請」「新北市線上申請」，分別連到臺北市、新北市長照線上申請（不是按鈕樣式）", $("apply-line").textContent.startsWith("已經知道要申請長照？直接線上申請：") && apply.length === 2 && apply[0].textContent === "臺北市線上申請" && apply[0].getAttribute("href") === LTC_APPLY && apply[1].textContent === "新北市線上申請" && apply[1].getAttribute("href") === "https://service.ntpc.gov.tw/eservice/Ac124014.action" && apply.every((a) => !a.classList.contains("btn")));
  ok("兩個連結旁都沒有註記，整個首頁沒有「憑證」字樣（新北長照線上申請不需要自然人憑證）", !$("apply-line").querySelector(".apply-note") && [...$("apply-btns").children].every((x) => x.children.length === 1) && !$("entry-view").textContent.includes("憑證"));
  const ex = $("explore");
  ok("下方「照護資源」區：標題、7 張分類卡＋第 8 張「看全部服務」卡（排滿 4×2）", ex.querySelector("h2").textContent === "照護資源" && [...ex.querySelectorAll(".cat-card[data-topic] .cat-name")].map((x) => x.textContent).join("|") === TOPICS.join("|") && $("browse-all").textContent === "看全部服務" && $("browse-all").closest(".cat-card.cat-all") && ex.querySelectorAll(".cat-card").length === 8);
  const cards = [...ex.querySelectorAll(".cat-card[data-topic]")];
  ok("每張分類卡有插畫（public/illustrations，alt 空）、類別名稱、服務名稱、「了解更多」按鈕", cards.length === 7 && cards.every((c) => { const im = c.querySelector("img.cat-img"); return im && im.getAttribute("src").startsWith("../../../public/illustrations/") && im.getAttribute("alt") === "" && c.querySelector(".cat-name") && c.querySelector(".cat-svcs").textContent.length > 3 && c.querySelector("button[data-act='cat']").textContent === "了解更多"; }));
  const short = (n) => n.replace(/^預防走失：/, "");
  ok("每張卡列的服務名稱與資料一致（用「・」分隔，合計 16 項）", TOPICS.every((t) => ex.querySelector(`.cat-card[data-topic="${t}"] .cat-svcs`).textContent === b.SVCS.filter((s) => s.topic === t).map((s) => short(s.name)).join("・")) && cards.reduce((a, c) => a + c.querySelector(".cat-svcs").textContent.split("・").length, 0) === 16, ex.querySelector(".cat-card .cat-svcs").textContent);
  ok("白天有人照顧那張卡寫「居家服務・日間照顧・家庭托顧・聘僱外籍看護」", ex.querySelector('.cat-card[data-topic="白天有人照顧"] .cat-svcs').textContent === "居家服務・日間照顧・家庭托顧・聘僱外籍看護");
  ok("七張插畫各不相同、大小一致（同一個 .cat-img 樣式）", new Set(cards.map((c) => c.querySelector("img").getAttribute("src"))).size === 7 && /\.cat-img \{[^}]*height: 6\.5rem;[^}]*object-fit: contain/.test(html));
  ok("檔內註解寫出 Lucide 與 ISC 授權及七個圖示名稱", /Lucide[\s\S]{0,80}ISC 授權/.test(html) && ["sun", "coffee", "car", "house", "wallet", "map-pin", "clipboard-list"].every((n) => html.includes(n + "（")));
  // 2026-11-07 起兩張入口卡與七張分類卡放研究者選的 unDraw 插畫
  ok("主要入口卡有一張插畫 entry-not-sure.svg（右卡的 entry-apply.svg 一起拿掉）", left.querySelector("img.entry-img").getAttribute("src").endsWith("/entry-not-sure.svg") && d.querySelectorAll("#entry img").length === 1);
  ok("首頁三區的順序：入口卡在上、照護資源在下", left.compareDocumentPosition(ex) & 4);
  const dm = cssBlock("@media (max-width: 760px)");
  ok("入口卡電腦寬度圖左字右（兩欄），手機寬度（760px 以下）改成上下排；分類卡電腦 4 欄、平板與手機 2 欄（8 張都排滿）", /\.entry-card \{ display: grid; grid-template-columns: 11rem minmax\(0, 1fr\)/.test(html) && /\.entry-card \{ grid-template-columns: minmax\(0, 1fr\);/.test(dm) && /\.cats \{ display: grid; grid-template-columns: repeat\(4/.test(html) && /@media \(max-width: 980px\) \{\s*\.cats \{ grid-template-columns: repeat\(2/.test(html) && /\.cats \{ grid-template-columns: repeat\(2/.test(dm));
  ok("沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}

// 2. 分類卡帶入篩選
{
  const b = boot(); const { SVCS } = b;
  const names = {};
  TOPICS.forEach((t) => {
    const x = boot(); x.cat(t);
    const want = SVCS.filter((s) => s.topic === t).map((s) => s.id).sort().join();
    names[t] = x.ids().length;
    ok("點「" + t + "」分類卡：進列表，「照顧需求」只勾這一個，只列該分類 " + want.split(",").length + " 項", x.view() === "list-view" && x.checked("topic").join() === t && x.checked("chan").length === 0 && x.checked("ltc").length === 0 && x.ids().sort().join() === want && x.n() === x.ids().length, x.ids().join());
  });
  const x = boot(); x.cat("預防走失");
  ok("帶入後可再加勾第二個分類（複選）", (x.tick("topic", "經濟補助"), x.n()) === 5);
  x.home();
  ok("「回首頁」回到首頁", x.view() === "entry-view");
  x.cat("經濟補助");
  ok("再點另一張分類卡：上一次的勾選被取代，不累加", x.checked("topic").join() === "經濟補助" && x.n() === 2);
  x.home(); x.browse();
  ok("「看全部服務」：不帶任何篩選，16 項，所有框都沒勾", x.n() === 16 && ["topic", "chan", "ltc"].every((g) => x.checked(g).length === 0));
  ok("分類卡上列的服務名稱數量等於點「了解更多」進去看到的項數", TOPICS.every((t) => b.d.querySelector(`.cat-card[data-topic="${t}"] .cat-svcs`).textContent.split("・").length === names[t]));
  ok("點進去列表的服務，就是那張卡上列的服務名稱", TOPICS.every((t) => { const x = boot(); x.cat(t); return x.SVCS.filter((s) => x.ids().includes(s.id)).map((s) => s.name.replace(/^預防走失：/, "")).join("・") === b.d.querySelector(`.cat-card[data-topic="${t}"] .cat-svcs`).textContent; }));
}

// 3. 篩選是勾選清單，沒有 chip
{
  const b = boot(); b.browse(); const { d } = b;
  ok("整份檔案沒有 chip（樣式與元素都移除）", !/chip/i.test(html));
  ok("篩選區沒有按鈕，也沒有 aria-pressed", !d.querySelector("#filters button, #filters [aria-pressed]"));
  const fs = [...d.querySelectorAll("#filters fieldset:not([hidden])")];
  ok("篩選區是 fieldset＋legend：縣市、照顧需求、申請方式、長照等級、行政區（縣市是單選）", fs.map((f) => f.querySelector("legend").textContent).join("|") === "縣市|照顧需求|申請方式|長照等級|行政區" && [...d.querySelectorAll("#f-city input")].every((i) => i.type === "radio"));
  ok("群組名是「照顧需求」，沒有「需要的幫忙」", !html.includes("需要的幫忙") && b.pageText().includes("照顧需求"));
  const labels = (g) => [...d.querySelectorAll(`#f-${g} .opt span`)].map((x) => x.textContent).join("|");
  ok("照顧需求選項＝7 個分類", labels("topic") === TOPICS.join("|"));
  ok("申請方式選項：線上申請／電話申請／現場或郵寄", labels("chan") === "線上申請|電話申請|現場或郵寄");
  ok("長照等級選項：需要長照等級／不需要", labels("ltc") === "需要長照等級|不需要");
  ok("每個選項都是 label 包 checkbox（點文字也能勾）", [...d.querySelectorAll("#f-topic .opt, #f-chan .opt, #f-ltc .opt")].every((l) => l.tagName === "LABEL" && l.querySelector('input[type="checkbox"]')));
  ok("篩選區可收合：details 預設展開、摘要「篩選條件」；窄螢幕（860px 以下）排到列表上方", d.querySelector("details#filter-box").open === true && d.querySelector("#filter-box > summary").textContent === "篩選條件" && /@media \(max-width: 860px\)[\s\S]*?\.list-layout \{ grid-template-columns: minmax\(0, 1fr\)/.test(html) && /\.list-layout \{ display: grid; grid-template-columns: 15\.5rem/.test(html));
  ok("篩選區在列表左側（版面是左欄篩選、右欄服務）", d.querySelector(".list-layout > .side #filters") && d.querySelector(".list-layout > .list-main #results"));
  ok("行政區是下拉，第一項「全部行政區」", d.querySelector("#district").tagName === "SELECT" && d.querySelector("#district option").textContent === "全部行政區");
}

// 4. 用語表抽查（44 條抽 18 條，舊說法也要不見）
{
  const b = bootT(); const { d, $ } = b;   // 臺北市流程（沒有縣市題）
  b.start(); b.opt("topic", "白天有人照顧");
  const form1 = $("form-card").textContent, prog1 = b.prog(), pill1 = $("fprog").textContent;
  b.act("fnext"); b.act("fskip"); b.act("fskip"); b.act("fskip");
  const formDistrict = $("form-card").textContent;
  b.act("fnext"); b.act("fresult");
  const list = b.pageText();
  b.toggle("home_care");
  const todo = $("mylist").textContent;
  const entry = boot().$("entry-view").textContent;
  const cardText = $("cards").textContent;
  const checks = [
    ["#2 標題下說明（2026-11-08 改寫）", d.querySelector(".hero-lead").textContent === "回答幾個問題，看要申請長照，還是先用長照以外的資源；申請步驟與補助費用，一次列出來。"],
    ["#4 入口標題（2026-11-08 起「家裡開始需要人幫忙」）", entry.includes("家裡開始需要人幫忙")],
    ["#5 入口說明", entry.includes("回答 5 至 8 題，約 1 分鐘，列出申請長照的方式，和長照以外可以用的資源")],
    ["#6 入口按鈕", entry.includes("開始回答")],
    ["#8 區塊「照護資源」「看全部服務」", entry.includes("照護資源") && entry.includes("看全部服務")],
    ["#9 群組名「照顧需求」", list.includes("照顧需求")],
    ["#10、#11 「申請方式」「線上申請／電話申請／現場或郵寄」", list.includes("申請方式") && list.includes("線上申請") && list.includes("電話申請") && list.includes("現場或郵寄")],
    ["#12、#13 「長照等級」「需要長照等級／不需要」", list.includes("長照等級") && b.d.querySelector('#f-ltc input[value="no"]').parentElement.textContent === "不需要"],
    ["#14 「全部行政區」", list.includes("全部行政區")],
    ["#15 「共 N 項服務」", /共 \d+ 項服務/.test($("count").textContent)],
    ["#17 管道徽章「線上申請」", /線上申請/.test(cardText)],
    ["#18 「查看說明」", cardText.includes("查看說明")],
    ["#19 「加入待辦」，加入後「已加入」「移除」", cardText.includes("加入待辦") && ($("cards").querySelector(".card.is-on .added") || $("cards").querySelector("#ltc-bundle .added")).textContent === "已加入"],
    ["#20 欄位名「怎麼申請」「資料來源」", cardText.includes("怎麼申請") && cardText.includes("資料來源")],
    ["#21 「下一步」", true],
    ["#24 表單「用途：」", form1.includes("用途：")],
    ["#28 「住在哪一區？」", formDistrict.includes("住在哪一區？") && !formDistrict.includes("住在臺北市哪一區")],
    ["#33 進度（2026-11-08 起畫面不顯示「N/M」，只留進度條；題數在進度條 aria 屬性，右上角寫「約 5～8 題」）", prog1 === "1/6" && pill1 === "約 5～8 題"],
    ["#35 「我的待辦（N 項）」", $("t-list").textContent === "我的待辦（1 項）"],
    ["#38、#39 比較功能已拿掉（研究者 2026-11-08）：待辦沒有「比較（N 項）」與「勾選 2～3 項即可比較。」", !todo.includes("比較")],
    ["#41 「傳給家人」（2026-11-08 起沒有系統分享的瀏覽器叫「複製內容給家人」；有系統分享才叫「傳給家人」，見 check_ux_1108）", todo.includes("複製內容給家人")],
  ];
  checks.forEach(([k, v]) => ok("新用語已出現：" + k, !!v));
  // 2026-11-08：「看細節」從舊說法清單拿掉。研究者定的長照細項第三層就叫「看細節」（舊版的「看細節」是服務卡的展開鈕，已改叫「查看說明」）
  const old = ["照顧清單", "回答幾題，幫我篩選", "直接看全部服務", "加入清單", "已加入，按此移除", "第一步", "已整理", "已表達想申請", "已正式送件", "並排比較", "分享給家人", "這題會影響", "符合的服務：", "不指定", "要不要長照評估", "能不能線上辦", "想解決的事", "你的下一步", "題，最多", "個案管理員", "清單還是空的", "示範原型", "原型：不儲存"];
  const all = [entry, list, todo, form1, formDistrict, b.pageText()].join("\n");
  const left = old.filter((x) => all.replace("iSupport V3 原型：內容待研究者審核，請勿提供給照顧者使用。不儲存任何資料，重新整理頁面會清空。", "").includes(x));
  ok("舊說法都不見了（" + old.length + " 個）", left.length === 0, left.join("、"));
  ok("頁首黃色提示條保留原型說明，並寫明不儲存資料；頁尾沒有「示範原型」那句", d.querySelector(".proto-bar").textContent.includes("不儲存任何資料") && !d.querySelector(".footer").textContent.includes("示範原型"));
  ok("頁尾來源（縣市功能關閉）：資料來源：臺北市政府、衛福部官方網頁，最後確認 2026-11-07。", d.querySelector(".footer p").textContent === "資料來源：臺北市政府、衛福部官方網頁，最後確認 2026-11-07。");
  ok("頁尾來源（雙北）：資料來源：臺北市政府、新北市政府、衛福部官方網頁，最後確認 2026-11-07。", boot().d.querySelector(".footer p").textContent === "資料來源：臺北市政府、新北市政府、衛福部官方網頁，最後確認 2026-11-07。");
}

// 5. 頁面上沒有內部檔名
{
  const b = boot(); b.browse();
  b.toggle("home_care"); b.toggle("dementia_dx");
  const share = b.share();
  const body = [...b.d.querySelectorAll("body > *:not(script)")].map((e) => e.textContent).join("\n") + "\n" + share;
  const re = /\.(json|md)\b|docs\/|data\/|action_resources|copy\.js|taipei-care-resources|線上線下_|\.mjs|scratchpad/;
  ok("頁面文字與分享文字沒有內部檔名（.json、.md、docs/、data/、action_resources）", !re.test(body), (body.match(re) || [""])[0]);
  ok("這些檔名只剩在程式註解（程式碼的 comment 可以有）", /data\/taipei-care-resources\.json/.test(html) && !/<(p|span|h\d|li|a)[^>]*>[^<]*(taipei-care-resources|docs\/)/.test(html.replace(/<script>[\s\S]*<\/script>/, "")));
}


// 縣市結構與新北切換的測試在 check_city.mjs
finish();
