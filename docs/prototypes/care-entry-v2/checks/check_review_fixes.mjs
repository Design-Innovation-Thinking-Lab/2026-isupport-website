// 研究者審 breadboard v2 後的修正（2026-11-09），每一點各一組檢查。
//  1（已撤回）G5 不分緊急與預防；2 G1 的主要動作是先確認長照；3 G3 共照中心與據點都列出；
//  5 返回文字兩種；6 目前地區＋更改；7 分享預覽預設不含回答；8 補助試算的「還沒評估／不知道」；9 外部連結標示。
import { boot, walk, ok, finish, onePrimary, sleep } from "./lib.mjs";

/* ---- 1（已撤回）G5 不分緊急與預防：進入後直接是預防資源，沒有 110 ---- */
{
  const b = boot();
  b.go("G5");
  ok("G5 沒有分流，沒有緊急畫面與撥 110", !b.text().includes("現在已經找不到人") && !b.text().includes("想事先預防") && !b.d.querySelector('a[href="tel:110"]') && !b.d.querySelector('[data-go="G5-lost"]'));
  b.place("taipei");
  ok("G5 直接顯示預防資源：手鍊、指紋捺印、衛星定位器補助（臺北）", ["bracelet", "fingerprint", "gps"].every((id) => !!b.d.querySelector(`[data-res="${id}"]`)));
  const p = b.primaries()[0];
  ok("臺北的主要動作是預防走失手鍊（下載申請書）", p.textContent.includes("預防走失手鍊") && p.href.endsWith(".odt"));
  b.place("newtaipei");
  ok("新北：主要動作是手鍊線上申請，有指紋捺印，沒有衛星定位器補助", b.primaries()[0].href.includes("service.ntpc.gov.tw") && !!b.d.querySelector('[data-res="fingerprint"]') && !b.d.querySelector('[data-res="gps"]'));
  ok("G5 有「存下來給家人」", !!b.find("[data-act='share-open']", "存下來給家人"));
  onePrimary(b, "G5");
}

/* ---- 2 G1 主要動作 ---- */
{
  const b = boot();
  b.go("G1");
  const p = b.primaries()[0];
  ok("G1：主要動作是「先確認長照能不能申請、怎麼申請」", p.textContent.trim() === "先確認長照能不能申請、怎麼申請" && p.dataset.act === "start-flow");
  ok("G1：沒有「幫我判斷先走哪條」，也沒有找人手版佔位畫面", !b.text().includes("幫我判斷先走哪條") && !b.text().includes("題目待看護規則查證後設計") && !b.d.querySelector('[data-go="judge-hand"]'));
  ok("G1：三條路比較仍在頁面上（長照、外籍看護、住宿式機構）", ["ltc", "foreign", "residential"].every((r) => !!b.d.querySelector(`[data-route="${r}"]`)));
  ok("G1：沒有叫「申請」卻連到判斷的其他按鈕（連到判斷的只有主要動作一個）", b.d.querySelectorAll('#screen [data-act="start-flow"]').length === 1);
  const links = [...b.d.querySelectorAll("#g1-apply-line a")];
  ok("G1：次要連結「已經決定要申請：直接線上申請」連到臺北／新北線上申請", b.text().includes("已經決定要申請：直接線上申請") && links.length === 2 && links[0].href.includes("ltc.health.gov.taipei") && links[1].href.includes("service.ntpc.gov.tw"));
  const home = boot();
  const hl = [...home.d.querySelectorAll("#apply-line a")].map((a) => a.href);
  ok("G1 的線上申請連結和首頁小連結同一行為（同網址、新分頁）", JSON.stringify(hl) === JSON.stringify(links.map((a) => a.href)) && links.every((a) => a.target === "_blank"));
  ok("G1：沒有看護判斷佔位畫面（外籍看護的看細節同頁展開）", !b.d.querySelector('[data-go="judge-foreign"], [data-go="G1-foreign"]'));
  b.place("taipei");
  b.act("toggle", { key: "g1-foreign" });
  ok("G1：外籍看護「看細節」同頁展開，內容是官方辦理方式", !!b.$("x-g1-foreign") && b.$("x-g1-foreign").textContent.includes("病症暨失能診斷證明書") && b.screen() === "G1");
  onePrimary(b, "G1 展開外籍看護");
  ok("G1：住宿式機構「看細節」連到資源目錄的單項資源", !!b.d.querySelector('[data-go="resource"][data-param="residential"]'));
  b.click("[data-act='start-flow']");
  ok("按主要動作：進入判斷第 1 題", b.screen() === "q" && b.state().step === "stage");
  onePrimary(b, "G1 進入判斷");
}

/* ---- 3 G3 共照中心與據點都列出 ---- */
{
  for (const [city, dist] of [["taipei", "大安區"], ["newtaipei", "板橋區"]]) {
    const b = boot({ pre: (w) => { w.QUERY_DELAY_MS = 10; } });
    b.go("G3"); b.place(city, dist); b.act("query"); await sleep(80);
    ok(`G3（${city}）：共照中心與失智據點兩區塊都列出，不用先回答是否確診`, !!b.$("near-cc") && !!b.$("near-unit") && !b.text().includes("已確診失智了嗎"));
    ok(`G3（${city}）：共照中心附一句適用情況`, b.$("g3-cc-when").textContent.includes("還沒確診也可以聯絡") && b.$("g3-cc-when").textContent.includes("協助完成就醫診斷"));
    ok(`G3（${city}）：據點附一句適用情況（文字複製自 care-list）`, b.$("g3-unit-when").textContent.includes("服務極輕度至輕度失智的長輩，會再確認資格"));
    const first = b.$("g3-call");
    ok(`G3（${city}）：主要動作仍是「打給共照中心」`, first.textContent.trim() === "打給共照中心" && b.primaries().length === 1);
  }
  const b = boot({ pre: (w) => { w.QUERY_DELAY_MS = 10; } });
  b.go("G3"); b.place("taipei", "大安區"); b.act("query"); await sleep(80);
  const cu = b.$("g3-call-unit");
  ok("G3（臺北大安）：有次要動作「打給失智據點」，撥據點電話", !!cu && cu.textContent.trim() === "打給失智據點" && /^tel:\d/.test(cu.getAttribute("href")) && !cu.classList.contains("primary"));
  ok("G3（臺北大安）：據點列出 1～3 家有電話連結", (() => { const n = b.d.querySelectorAll("#near-unit li a[href^='tel:']").length; return n >= 1 && n <= 3; })());
}

/* ---- 5 返回文字兩種 ---- */
{
  const ANS = { stage: "none", dx: "confirmed", life: "most", inpatient: "no" };
  const g1 = boot();
  g1.go("G1"); g1.place("taipei"); g1.click("[data-act='start-flow']");
  walk(g1, ANS);
  ok("從 G1 進入判斷：結果頁按鈕寫「回到找人來照顧長輩」", !!g1.find("[data-act='to-goal']", "回到找人來照顧長輩") && g1.find("[data-act='to-goal']").textContent.trim() === "回到找人來照顧長輩");
  g1.act("to-goal");
  ok("按下去回到 G1", g1.screen() === "G1");
  const h = boot();
  walk(h, { ...ANS, city: "taipei" });
  ok("從首頁「不確定從哪裡開始」進入：結果頁按鈕寫「回到照顧資源首頁」", h.find("[data-act='to-goal']").textContent.trim() === "回到照顧資源首頁");
  h.act("to-goal");
  ok("按下去回到首頁", h.screen() === "home");
  /* 先去過 G2 又回首頁，再從首頁進入：不能沿用舊目標 */
  const m = boot();
  m.go("G2"); m.act("back"); walk(m, { ...ANS, city: "taipei" });
  ok("去過 G2 又回首頁，再從首頁進入判斷：仍寫「回到照顧資源首頁」", m.find("[data-act='to-goal']").textContent.trim() === "回到照顧資源首頁");
}

/* ---- 6 目前地區＋更改 ---- */
{
  const b = boot();
  b.go("G1");
  ok("還沒選地區：顯示縣市選單，沒有「目前地區」", !!b.$("pl-city") && !b.$("place-bar"));
  b.place("taipei");
  ok("選了縣市：改顯示「目前地區：臺北市」＋「更改」", !!b.$("place-bar") && b.$("place-bar").textContent.includes("目前地區：臺北市") && !!b.find("[data-act='place-edit']", "更改") && !b.$("pl-city"));
  b.act("home"); b.go("G4");
  ok("換到 G4：沿用地區，不再問縣市", b.$("place-now").textContent === "臺北市" && !b.$("pl-city"));
  b.act("place-edit");
  ok("按「更改」：出現縣市選單", !!b.$("pl-city"));
  b.place("newtaipei");
  ok("改選新北市：顯示「目前地區：新北市」", b.$("place-now").textContent === "新北市");
  b.act("home"); b.go("G3");
  ok("G3 需要行政區：只有縣市沒有行政區時，仍顯示行政區選單", !!b.$("pl-district"));
  b.place("newtaipei", "板橋區");
  ok("G3 選了行政區：顯示「目前地區：新北市板橋區」", b.$("place-now").textContent === "新北市板橋區");
  b.act("home"); b.go("G1");
  ok("只需要縣市的 G1 不問行政區，只顯示縣市", b.$("place-now").textContent === "新北市");
  b.act("home"); b.go("G3");
  ok("再回 G3：行政區沿用", b.$("place-now").textContent === "新北市板橋區");
  ok("地區只存在記憶體：頁面沒有用 localStorage／sessionStorage／cookie", !/localStorage|sessionStorage|document\.cookie/.test(b.d.documentElement.outerHTML.replace(/<script>[\s\S]*<\/script>/, "")) && !/localStorage|sessionStorage|document\.cookie/.test(b.d.querySelector("script").textContent));
  /* 判斷題裡：已知縣市就不再問 */
  const q = boot();
  q.go("G1"); q.place("taipei"); q.click("[data-act='start-flow']");
  q.opt("stage", "waiting"); q.act("next");
  ok("已在別頁選過縣市：判斷題不再問居住地，直接出結果", q.screen() === "result");
}

/* ---- 7 分享預覽：預設不含回答 ---- */
{
  const b = boot();
  walk(b, { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  b.act("share-open");
  ok("按「存下來給家人」：先出現預覽畫面", b.screen() === "share" && !!b.$("share-preview-label") && b.$("share-preview-label").textContent.includes("預覽"));
  const prim = b.primaries()[0];
  ok("預覽畫面的主要動作是「傳給家人」或「複製文字給家人」（沒有系統分享時）", /傳給家人|複製文字給家人/.test(prim.textContent) && prim.dataset.act === "share-do");
  onePrimary(b, "分享預覽");
  const ANSWERS = ["已確診失智", "日常生活大部分需要人幫忙", "目前沒有住院", "還沒申請長照"];
  const t0 = b.$("next-text").textContent;
  ok("預設內容不含長輩的回答（確診、日常生活、住院、身分）", ANSWERS.every((a) => !t0.includes(a)) && !t0.includes("我的回答"), t0.slice(0, 60));
  ok("預設內容有建議、下一步、正式網址與電話、資料來源與查核日", ["現在先做：", "下一步：", "正式網址與電話：", "資料來源與查核日："].every((k) => t0.includes(k)));
  ok("預設內容不含「原因：」那句（它由回答推出）", !t0.includes("原因："));
  const cb = b.$("share-answers");
  ok("有「附上我的回答」勾選框，預設沒勾", !!cb && !cb.checked && b.text().includes("附上我的回答"));
  cb.checked = true; cb.dispatchEvent(new b.w.Event("change", { bubbles: true }));
  const t1 = b.$("next-text").textContent;
  ok("勾選後才加入長輩的回答", t1.includes("我的回答：") && t1.includes("已確診失智") && t1.includes("日常生活大部分需要人幫忙") && t1.includes("原因："));
  const cb2 = b.$("share-answers"); cb2.checked = false; cb2.dispatchEvent(new b.w.Event("change", { bubbles: true }));
  ok("取消勾選後回答又移除", !b.$("next-text").textContent.includes("我的回答："));
  b.act("share-do"); await sleep(10);
  ok("實際複製的是預覽上的文字（不含回答）", b.state().share.text === b.$("next-text").textContent);
  /* 目標頁的分享沒有回答可附 */
  const g = boot();
  g.go("G2"); g.act("share-open");
  ok("目標頁的分享預覽沒有「附上我的回答」", g.screen() === "share" && !g.$("share-answers"));
}

/* ---- 8 補助試算：還沒評估／不知道 ---- */
{
  const b = boot();
  b.go("G4"); b.act("toggle", { key: "g4-calc" });
  const sel = b.$("calc-level");
  ok("等級選項第一項是「還沒評估／不知道」，預設選它", sel.options[0].textContent === "還沒評估／不知道" && sel.value === "" && sel.options.length === 8);
  ok("選「還沒評估／不知道」：顯示各等級範圍，並說明要先申請長照、照管專員到家評估才知道等級", !!b.$("calc-range") && b.$("calc-range").textContent.includes("各等級的範圍") && b.$("calc-range").textContent.includes("申請長照") && b.$("calc-range").textContent.includes("到家評估"));
  ok("範圍用的是 care-list 的數字：每月額度 10,020～36,180 元", b.$("calc-range").textContent.includes("10,020～36,180 元"));
  ok("日照全日自付範圍：一般戶 108～205 元", b.$("calc-range").textContent.includes("108～205 元"));
  b.select("calc-level", "3");
  ok("選第 3 級：一般戶日照全日自付 134 元（與 care-list 檢查相同）", b.$("calc-level-result").textContent.includes("自付 134 元") && b.$("calc-level-result").textContent.includes("15,460 元"));
  b.select("calc-level", "");
  b.select("calc-ident", "class2");
  ok("改選第二類身分：範圍跟著變（日照 5%：33～64 元）", b.$("calc-range").textContent.includes("33～64 元"));
  onePrimary(b, "G4 試算");
}

/* ---- 9 外部連結 ---- */
{
  const pages = [["home", () => boot()], ["G1", () => { const b = boot(); b.go("G1"); return b; }]];
  for (const [name, mk] of pages) {
    const b = mk();
    const ext = [...b.d.querySelectorAll("#screen a[target='_blank']")];
    ok(`${name}：外部連結都用 target=_blank 並含 noopener`, ext.length >= 2 && ext.every((a) => (a.rel || "").includes("noopener")), "共 " + ext.length);
    ok(`${name}：每個外部連結旁標示「會開新分頁離開本站」`, ext.every((a) => { let n = a.nextElementSibling; return !!n && n.classList.contains("ext-note") && n.textContent.includes("會開新分頁離開本站"); }));
  }
  const h = boot();
  const guide = h.$("to-v2-guide");
  ok("首頁「前往 V2 照顧指南」：href=#v2-guide、新分頁、有標示", guide.getAttribute("href") === "#v2-guide" && guide.target === "_blank" && guide.nextElementSibling.textContent.includes("會開新分頁離開本站"));
  const before = JSON.stringify({ s: h.state().screen, p: h.state().place });
  guide.click();
  ok("按外部連結後，本頁的畫面與地區不變", JSON.stringify({ s: h.state().screen, p: h.state().place }) === before);
  const r = boot();
  walk(r, { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city: "taipei" });
  const cta = r.$("r-cta-main");
  ok("結果頁的線上申請按鈕：新分頁、noopener、旁邊有標示", cta.target === "_blank" && cta.rel.includes("noopener") && cta.nextElementSibling.textContent.includes("會開新分頁離開本站"));
}
finish();
