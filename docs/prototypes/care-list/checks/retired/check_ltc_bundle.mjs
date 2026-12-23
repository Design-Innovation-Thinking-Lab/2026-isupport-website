// 2026-11-08：長照服務合併成一張長照卡、表單縮高、背景連續圖樣。
import fs from "node:fs";
import { boot, fill, ok, finish, html, root } from "./lib.mjs";

// 1. 看全部服務：一張長照卡、6 個子卡；非長照服務各自一張
{
  const b = boot(); b.browse(); const d = b.d;
  const lb = d.querySelectorAll("#ltc-bundle");
  const subs = [...d.querySelectorAll("#ltc-bundle .card")].map((c) => c.dataset.id);
  ok("長照卡只有 1 張，標題「長照服務：一次申請，評估後依需要安排」", lb.length === 1 && lb[0].querySelector("h3").textContent === "長照服務：一次申請，評估後依需要安排");
  ok("長照卡裡 6 個子卡：居家、日照、家托、喘息、長照輔具、交通接送", subs.join() === "home_care,day_care,family_care,respite,aids_ltc,transport", subs.join());
  // 2026-11-08：子卡裡有「算我家要付多少」（data-act=calc-go），沒有加入待辦或移除按鈕
  ok("子卡都沒有加入待辦按鈕（只有「算我家要付多少」）；長照卡只有一個「加入待辦：申請長照」", [...d.querySelectorAll("#ltc-bundle .card button[data-act]")].every((x) => x.dataset.act === "calc-go" && x.textContent === "算我家要付多少") && d.querySelectorAll('#ltc-bundle [data-act="toggle-ltc"]').length === 1 && d.querySelector('#ltc-bundle [data-act="toggle-ltc"]').textContent === "加入待辦：申請長照");
  const others = [...d.querySelectorAll("#cards > .card")];
  ok("非長照服務仍是獨立卡（10 張），各有「加入待辦」", others.length === 10 && others.every((c) => c.querySelector('[data-act="toggle"]').textContent.trim() === "加入待辦"));
  ok("「共 16 項服務」仍以服務計數", b.n() === 16 && b.ids().length === 16);
  // 2026-11-08：長照卡多列小規模多機能、專業服務兩項介紹（不在 16 項服務、不加入待辦），所以寫「這 8 項」
  ok("長照卡寫「這 8 項用同一張長照申請，不用分開申請。照管專員到家評估後，才決定能用哪幾項。」與送出後誰會聯絡你（臺北：24 小時內來電）", lb[0].querySelector(".ltc-lead").textContent === "這 8 項用同一張長照申請，不用分開申請。照管專員到家評估後，才決定能用哪幾項。" && lb[0].querySelector(".ltc-after").textContent.includes("照管專員一般在 24 小時內來電"));
  ok("臺北家庭托顧的申請方式（電話）和長照卡不同，子卡另外標「電話申請」；其他子卡沒有徽章", b.card("family_care").querySelector(".tag")?.textContent === "電話申請" && ["home_care", "day_care", "respite", "aids_ltc", "transport"].every((id) => !b.card(id).querySelector(".tag")));
  ok("長照卡橫跨整排（grid-column 1 / -1）", /\.ltc-bundle \{ grid-column: 1 \/ -1;/.test(html));
}

// 2. 篩選「出門就醫」：長照卡只含交通接送
{
  const b = boot(); b.browse(); b.tick("topic", "出門就醫");
  ok("篩出門就醫：長照卡只含交通接送", [...b.d.querySelectorAll("#ltc-bundle .card")].map((c) => c.dataset.id).join() === "transport");
  b.tick("topic", "出門就醫"); b.tick("topic", "預防走失");
  ok("篩預防走失：沒有長照卡", !b.d.querySelector("#ltc-bundle"));
}

// 3. 加入與移除
{
  const b = boot(); b.browse(); const d = b.d;
  b.toggleLtc();
  ok("按「加入待辦：申請長照」：待辦 1 項「申請長照」，底下列 6 項", d.querySelectorAll("#list-items > .li-item").length === 1 && d.querySelector("#list-items .li-item--ltc h3").textContent.startsWith("申請長照") && d.querySelectorAll("#list-items .li-sub").length === 6 && b.$("t-list").textContent === "我的待辦（1 項）" && b.$("jump-n").textContent === "1");
  ok("長照卡變成「已加入」＋「移除」", d.querySelector("#ltc-bundle .added").textContent === "已加入" && d.querySelector('#ltc-bundle [data-act="toggle-ltc"]').textContent === "移除");
  b.toggleLtc();
  ok("再按移除：待辦清空", !!b.$("list-empty") && b.$("t-list").textContent === "我的待辦（0 項）");
  // 篩選後加入，只加入看得到的長照服務
  b.tick("topic", "讓自己喘口氣"); b.toggleLtc();
  ok("篩「讓自己喘口氣」後加入：待辦的長照只含喘息服務", [...d.querySelectorAll("#list-items .li-sub")].map((x) => x.dataset.id).join() === "respite");
}

// 4. 外籍看護、長照等級
{
  const hp = boot(); fill(hp, { topics: ["白天有人照顧"], day: "helper" });
  ok("家裡有外籍看護：長照卡內居家服務顯示「不能使用」提示", !!hp.card("home_care").querySelector(".blocked") && hp.d.getElementById("ltc-bundle").contains(hp.card("home_care")));
  const none = boot(); fill(none, { topics: ["白天有人照顧"], ltc: "none" });
  ok("長照等級答「還沒有」：長照卡底有「下一步　線上提出申請」，子卡沒有", none.d.querySelector("#ltc-bundle .ltc-foot .next-step").textContent === "下一步　線上提出申請" && !none.d.querySelector("#ltc-bundle .card .next-step"));
  const nt = boot(); fill(nt, { city: "newtaipei", topics: ["白天有人照顧"] });
  ok("新北：送出後寫新北的聯絡方式；家庭托顧和其他長照同為線上申請，子卡不另標徽章", nt.d.querySelector("#ltc-bundle .ltc-after").textContent.includes("照管專員到府評估；之後個管師、特約單位與你聯絡") && !nt.card("family_care").querySelector(".tag"));
  ok("沒有執行錯誤", [hp, none, nt].every((x) => x.errors.length === 0), [hp, none, nt].flatMap((x) => x.errors).join("/"));
}

// 5. 表單縮高與背景圖樣（數值，實際高度由研究者用瀏覽器確認）
{
  const css = (sel) => (html.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\{([^}]*)\\}")) || [])[1] || "";
  ok("表單卡 padding 1rem 1.5rem 1.25rem、間距 0.75rem", /padding: 1rem 1\.5rem 1\.25rem;/.test(css(".fcard")) && /gap: 0\.75rem;/.test(css(".fcard")));
  ok("左欄不再固定最小高度 17rem", !/min-height: 17rem/.test(css(".fleft")));
  ok("選項方塊改橫排、最小高度 3.25rem", /flex-direction: row;/.test(css(".otile")) && /min-height: 3\.25rem;/.test(css(".otile")));
  ok("對話框字級 1.2rem、主按鈕高 3rem", /font-size: 1\.2rem;/.test(css(".fbubble")) && /min-height: 3rem;/.test(css(".fbtn")));
  ok("背景街景改成連續圖樣（420px 一格、repeat）", /--form-bg-image: url\("\.\.\/\.\.\/\.\.\/public\/illustrations\/form-background-city\.svg"\) 0 0 \/ 420px auto repeat,/.test(html));
  const svg = fs.readFileSync(root + "/public/illustrations/form-background-city.svg", "utf8");
  ok("背景街景的淺灰改深（#f2f2f2、#e6e6e6 換成藍灰），人物與主色不動", !/#f2f2f2|#e6e6e6/i.test(svg) && /#d6e2ef/.test(svg) && /#c3d3e4/.test(svg) && /#6c63ff/.test(svg));
}
// 6. 11-08 研究者回饋：摘要一個按鈕、卡片等高、下一步沒有藍色左條
{
  const b = boot(); fill(b, { topics: ["白天有人照顧"], ltc: "none", day: "none" });
  // 2026-11-08：跳過的題目（這條路徑跳過日常生活題）在摘要多一個「補答」，「修改回答」仍只有一個
  ok("摘要的「修改回答」只有一個；其他按鈕只有跳過題目的「補答」", b.d.querySelectorAll('#summary [data-act="edit-all"]').length === 1 && b.d.querySelector("#summary [data-act='edit-all']").textContent === "修改回答" && [...b.d.querySelectorAll("#summary button")].every((x) => x.dataset.act === "edit-all" || (x.dataset.act === "edit" && x.textContent === "補答" && !!x.closest(".sum-item--skipped"))));
  const css = (sel) => (html.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\{([^}]*)\\}")) || [])[1] || "";
  ok("服務卡同一排等高（.cards align-items: stretch）", /align-items: stretch;/.test(css(".cards")));
  ok("下一步沒有藍色左條與底色，連結是外框按鈕", !/border-left|background/.test(css(".next-step")) && /border: 1\.5px solid var\(--color-primary\)/.test(css(".next-step a")));
  const foot = b.d.querySelector("#ltc-bundle .ltc-foot");
  ok("長照卡底：先寫送出後，下一步與加入按鈕排在同一列（.ltc-acts）", foot.children[0].classList.contains("ltc-after") && foot.children[1].classList.contains("ltc-acts") && foot.children[1].querySelector(".next-step") && foot.children[1].querySelector('[data-act="toggle-ltc"]'));
  ok("手機寬度篩選條件預設收合（matchMedia 760px）", /matchMedia\("\(max-width: 760px\)"\)\.matches\) \$\("filter-box"\)\.open = false;/.test(html));
}
finish();
