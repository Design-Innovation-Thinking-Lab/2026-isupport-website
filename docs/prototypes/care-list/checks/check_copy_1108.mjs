// 畫面用字檢查：結果頁的標題、按鈕、說明是寫給照顧者看的，不能直接搬規格或驗收條件的用詞。
// 為什麼有這支：2026-11-08 研究者看結果頁，指出「這一步有沒有提出長照申請：這一步先諮詢…」看不懂、
// 「之後會發生什麼」應該叫「下一步」、撥 1966 當主按鈕卻又兩次寫「也可以線上申請」、答「有走失」後直接跳出一堆小字。
// 這些字都照規格寫，其他檢查全過；這支專門擋「照規格寫，但讀者看不懂」的情況。
// 12 列 × 兩市各走一次，每頁查：
//   (1) 畫面和分享文字沒有規格用詞（SPEC_TERMS）；
//   (2) 只有一個主要按鈕，沒有第二顆按鈕；
//   (3) 另一條路只出現一次：主按鈕是電話時，「線上申請」最多一次；主按鈕是線上申請時，「1966」最多一次（同時可以做、附近單位不算）；
//   (4) 按鈕下方那一句「算不算申請長照」短而直接：20 字內、含「申請」、沒有冒號標題；
//   (6) 專有名詞（照管專員、個管師、共照中心、據點、出院準備小組、PAC）在內文第一次出現時接著括號白話（標題、按鈕、連結不算）；分享文字也一樣；
//   (7) 沒有法規用語「法定身分條件」「給付門檻」「取得給付」；
//   (8) 電話不打架：「同時可以做」與「附近的單位」各最多一支備援電話；整張主卡片出現兩支以上不同電話時，寫明先打哪支；
//   (5) 出現走失選答時，答「有」先看到「建議申請…」大字和一個按鈕（次要樣式，整頁主要按鈕仍只有一個），細節收在預設收合的「看細節」，並說清楚申請的是手鍊。
// 2026-11-08 冷讀（沒看過規格的子代理只讀畫面文字）另外指出：走失卡的主要按鈕和結果按鈕並列分不出先後、「正式申請」不知道申請什麼、「可以同時線上申請」的「同時」看不懂，已改。
// 2026-11-08 第二輪（研究者回「照建議」）：冷讀讀者看不懂上面那些專有名詞、法規用語，也看不出 1966、1999 轉 1875、單位電話要先打哪支，加 (6)～(8)。
// 換別的 HTML 檔：HTML_FILE=路徑 node check_copy_1108.mjs（用來確認這支檢查抓得到舊版的問題）。
import { boot, walk, ok, finish } from "./lib.mjs";

const SPEC_TERMS = ["這一步有沒有", "之後會發生什麼", "諮詢與轉介", "次要：", "次要是", "主要 CTA", "結果表", "驗收", "我的下一步"];
const TERMS = ["照管專員", "個管師", "共照中心", "據點", "出院準備小組", "PAC"];
const LAW_TERMS = ["法定身分條件", "給付門檻", "取得給付"];
const ORDER_RE = /先打上面按鈕的那一家|這支電話可以之後再打/;
/* 第一次出現的位置後面（或前面）緊接著全形括號，就算有解釋 */
const unglossed = (s) => TERMS.filter((t) => { const i = s.indexOf(t); return i >= 0 && s[i + t.length] !== "（" && s[i - 1] !== "（"; });
/* 主卡片的內文：去掉標題、按鈕、連結、資料來源（這些地方不加括號） */
const bodyText = (b) => { const c = b.$("r-main").cloneNode(true); c.querySelectorAll("h2,h3,summary,a,button,.cite").forEach((x) => x.remove()); return c.textContent; };
/* 主卡片上出現的不同電話 */
const phonesOf = (el) => { const set = new Set([...el.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute("href").slice(4))); const t = el.textContent; if (t.includes("1966")) set.add("1966"); if (/1999\s*轉\s*1875/.test(t)) set.add("1999,1875"); return set; };
const DIST = { taipei: "大安區", newtaipei: "三重區" };
const REPS = {
  1: () => ({ stage: "cm" }),
  2: (city) => ({ stage: "waiting", city }),
  3: (city) => ({ stage: "none", dx: "confirmed", life: "rarely", city, district: DIST[city] }),
  4: (city) => ({ stage: "none", dx: "suspect", life: "rarely", city, district: DIST[city] }),
  5: (city) => ({ stage: "none", dx: "none", life: "rarely", city }),
  6: (city) => ({ stage: "none", dx: "suspect", life: "most", inpatient: "yes", city }),
  7: (city) => ({ stage: "none", dx: "suspect", life: "unsure", inpatient: "no", city }),
  8: (city) => ({ stage: "none", dx: "confirmed", life: "most", inpatient: "no", city }),
  9: (city) => ({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["age65"], city }),
  10: (city) => ({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["none"], city }),
  11: (city) => ({ stage: "none", dx: "none", life: "most", inpatient: "no", elder: ["none"], city }),
  12: (city) => ({ stage: "none", dx: "suspect", life: "most", inpatient: "no", elder: ["unsure"], city }),
};
const count = (s, k) => s.split(k).length - 1;
/* 第一層主卡片的文字，去掉「同時可以做」與「附近的單位」（那是另一件事，可以有自己的電話） */
const mainText = (b) => {
  const c = b.$("r-main").cloneNode(true);
  for (const sel of ["#r-codo", "#r-near"]) { const x = c.querySelector(sel); if (x) x.remove(); }
  return c.textContent;
};

for (const [n, rep] of Object.entries(REPS)) {
  for (const city of n === "1" ? ["taipei"] : ["taipei", "newtaipei"]) {
    const b = boot();
    walk(b, rep(city));
    const name = `第 ${n} 列（${city === "taipei" ? "臺北" : "新北"}）`;
    const main = b.$("r-main");
    ok(`${name}：走到這一列`, !!main && main.dataset.row === n, main ? main.dataset.row : "沒有結果頁");
    if (!main) continue;
    const page = b.$("result-view").textContent + "\n" + (b.$("next-text") ? b.$("next-text").textContent : "");
    const hit = SPEC_TERMS.filter((t) => page.includes(t));
    ok(`${name}：畫面與分享文字沒有規格用詞`, hit.length === 0, hit.join("、"));
    const primaries = b.$("r-cta").querySelectorAll(".btn--primary"), secondBtn = b.$("r-cta").querySelectorAll(".btn").length - primaries.length;
    ok(`${name}：只有一個主要按鈕，沒有第二顆`, primaries.length === 1 && secondBtn === 0, `主要 ${primaries.length}、其他 ${secondBtn}`);
    const href = primaries[0] ? primaries[0].getAttribute("href") || "" : "", t = mainText(b);
    if (href.startsWith("tel:")) ok(`${name}：主按鈕是電話，「線上申請」最多出現一次`, count(t, "線上申請") <= 1, `出現 ${count(t, "線上申請")} 次`);
    else if (/^https?:/.test(href) && /申請/.test(primaries[0].textContent)) ok(`${name}：主按鈕是線上申請，「1966」最多出現一次`, count(t, "1966") <= 1, `出現 ${count(t, "1966")} 次`);
    const ap = b.$("r-applied") ? b.$("r-applied").textContent.trim() : "";
    ok(`${name}：按鈕下方一句說明算不算申請長照（20 字內、沒有冒號標題）`, ap.length > 0 && ap.length <= 20 && ap.includes("申請") && !/[：:]/.test(ap), ap);
    const ug = unglossed(bodyText(b));
    ok(`${name}：專有名詞在內文第一次出現時有括號白話`, ug.length === 0, ug.join("、"));
    const ugShare = b.$("next-text") ? unglossed(b.$("next-text").textContent) : [];
    ok(`${name}：分享文字裡的專有名詞第一次出現時有括號白話`, ugShare.length === 0, ugShare.join("、"));
    const law = LAW_TERMS.filter((x) => page.includes(x));
    ok(`${name}：沒有法規用語`, law.length === 0, law.join("、"));
    for (const sel of ["#r-codo", "#near-order"]) { const el = b.d.querySelector(sel); if (el) ok(`${name}：${sel === "#r-codo" ? "同時可以做" : "附近的單位"}最多一支備援電話`, el.querySelectorAll('a[href^="tel:"]').length <= 1); }
    const ph = phonesOf(main);
    ok(`${name}：出現兩支以上不同電話時寫明先打哪支`, ph.size < 2 || ORDER_RE.test(main.textContent), [...ph].join("、"));
    const yes = b.d.querySelector('#lost [data-act="lost"][data-v="yes"]');
    if (yes) {
      yes.click();
      const card = b.$("lost-card"), title = b.$("lost-title"), det = card && card.querySelector("details.fold");
      ok(`${name}：答「有走失」後先看到「建議申請…」大字`, !!title && title.textContent.startsWith("建議申請") && card.firstElementChild === title, title ? title.textContent : "沒有大字標題");
      ok(`${name}：走失卡只有一個按鈕（次要樣式，整頁主要按鈕仍只有一個），細節收在預設收合的「看細節」`, !!card && card.querySelectorAll(".btn").length === 1 && b.d.querySelectorAll("#r-main .btn--primary, #lost .btn--primary").length === 1 && !!det && !det.open);
      ok(`${name}：走失卡說清楚申請的是手鍊`, !!card && /申請手鍊/.test(card.textContent));
      const lostHit = SPEC_TERMS.filter((x) => card && card.textContent.includes(x));
      ok(`${name}：走失卡沒有規格用詞`, lostHit.length === 0, lostHit.join("、"));
    }
  }
}
finish();
