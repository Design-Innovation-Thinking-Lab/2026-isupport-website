// 新增：辦理步驟（取代手動狀態）與傳給家人
import { boot, fill, ok, finish, html, LTC_APPLY, LTC_PROGRESS, outsideRoster } from "./lib.mjs";

const add = (b, ids) => ids.forEach((id) => b.toggle(id));
const names = (b, ids) => ids.map((id) => b.SVCS.find((s) => s.id === id).name).join("、");
const keys = (b) => b.steps().map((s) => s.key).join(",");
// 2026-11-08 起辦理步驟不顯示網址文字（改成按鈕或連結文字），網址在 href；hrefs 取出一步裡所有連結網址
const hrefs = (st) => [...st.el.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"));
// 畫面上的一行轉成「傳給家人」文字裡的寫法：連結換回網址，「撥打 1966」換回 1966
const asShared = (li) => { const c = li.cloneNode(true); c.querySelectorAll("a[href]").forEach((a) => { const h = a.getAttribute("href"); a.textContent = h.startsWith("tel:") ? a.textContent.replace(/^撥打 /, "") : h; }); return c.textContent.replace(/\s+/g, " ").trim(); };
const printPlan = (label, b) => { console.log("  【" + label + "】"); b.steps().forEach((s, i) => { console.log(`   第 ${i + 1} 步　${s.title}`); [...s.el.querySelectorAll("li")].forEach((li) => console.log("      " + li.textContent.replace(/\s+/g, " "))); }); };

// 1. 沒有待辦就沒有步驟；沒有手動狀態
{
  const b = boot(); b.browse();
  ok("待辦是空的：沒有辦理步驟，只有空狀態", !b.$("plan") && !!b.$("list-empty"));
  add(b, ["home_care"]);
  ok("加入一項：出現辦理步驟，刪掉了手動狀態（已整理／已表達想申請／已正式送件）", !!b.$("plan") && !/已整理|已表達想申請|已正式送件|本頁只能整理/.test(b.$("mylist").textContent) && b.d.querySelectorAll("#mylist input[data-k]").length === 0);
}

// 2. 長照服務合併成一步
{
  const b = boot(); b.browse();
  // 2026-11-08 起長照卡整組加入：看全部服務時加入的是長照卡上的 6 項
  add(b, ["home_care"]);
  const ids = [...b.d.querySelectorAll("#ltc-bundle .card")].map((c) => c.dataset.id);
  const st = b.steps();
  ok("長照卡上的 " + ids.length + " 項要長照等級的服務合併成「一步」", ids.length === 6 && st.length === 1 && st[0].key === "ltc", keys(b));
  ok("標題「提出一次長照申請：A、B…」，名稱依長照卡上的順序", st[0].title === "提出一次長照申請：" + names(b, ids), st[0].title);
  const links = [...st[0].el.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  ok("附線上申請網址（＝json 的 ltc_apply）與 1966（可撥打）", links.includes(LTC_APPLY) && links.includes("tel:1966") && st[0].text.includes("1966"), links.join());
  ok("寫了誰會聯絡你：照管專員一般在 24 小時內來電（臺北市官方時限）", st[0].text.includes("誰會聯絡你") && st[0].text.includes("照管專員一般在 24 小時內來電"), st[0].text);
  ok("沒有查詢申辦進度（還沒回答長照等級題）", !st[0].text.includes("查詢申辦進度"));
  // 加入一項不用長照等級的服務：另成一步，不併進長照申請
  add(b, ["gps"]);
  ok("再加不需要長照等級的衛星定位：另一步，長照那步不變", keys(b) === "ltc,onsite" && b.steps()[0].title === st[0].title);
}

// 3. 長照等級三種答案
{
  const run = (v) => { const b = boot(); fill(b, { topics: ["白天有人照顧"], ltc: v }); add(b, ["home_care", "day_care"]); return b; };
  const none = run("none"), unsure = run("unsure"), have = run("have");
  ok("答「還沒有」：步驟寫「提出一次長照申請：居家服務、日間照顧、家庭托顧」（白天有人照顧的長照卡整組），附申請網址", none.steps()[0].title === "提出一次長照申請：居家服務、日間照顧、家庭托顧" && hrefs(none.steps()[0]).includes(LTC_APPLY));
  ok("答「不確定」：同樣是提出申請，多一行「查詢申辦進度」連到 json 的 ltc_progress", unsure.steps()[0].title.startsWith("提出一次長照申請") && [...unsure.steps()[0].el.querySelectorAll("a")].some((a) => a.getAttribute("href") === LTC_PROGRESS));
  const h = have.steps()[0];
  ok("答「有」：步驟改成「聯絡你的個管師，加入：居家服務、日間照顧、家庭托顧」，沒有申請網址、沒有 1966", h.title === "聯絡你的個管師，加入：居家服務、日間照顧、家庭托顧" && !h.text.includes(LTC_APPLY) && !h.text.includes("1966") && have.steps().length === 1, h.text);
  ok("答「有」：寫誰會聯絡你（個管師），沒有未經官方的時間", h.text.includes("誰會聯絡你：個管師和你討論照顧計畫") && !h.text.includes("小時"));
  const skip = boot(); skip.browse(); add(skip, ["home_care"]);
  ok("沒答長照等級題：預設當作還沒有，寫提出申請", skip.steps()[0].title.startsWith("提出一次長照申請"));
  // 改答案，步驟跟著變
  have.edit("ltc"); have.opt("ltc", "none"); have.editDone();
  ok("改答案（有→還沒有），辦理步驟跟著改", have.steps()[0].title.startsWith("提出一次長照申請") && hrefs(have.steps()[0]).includes(LTC_APPLY));
}

// 4. 懷疑失智排第一
{
  const run = (extra) => { const b = boot(); fill(b, { topics: ["白天有人照顧"], ltc: "none", day: "none", dx: "suspect" }); add(b, extra); return b; };
  const a = run(["home_care", "day_care"]);
  ok("答「還沒確診但懷疑」，待辦裡沒有確診服務：第一步仍是「先確認是否失智」，長照申請排第二", keys(a) === "dx,ltc" && a.steps()[0].title === "先確認是否失智", keys(a));
  ok("第一步指向失智症確診服務的管道：1999 轉 1875、誰會聯絡你", a.steps()[0].text.includes("1999 轉 1875") && a.steps()[0].text.includes("誰會聯絡你：共照中心個案管理師") && [...a.steps()[0].el.querySelectorAll("a")].some((x) => x.getAttribute("href") === "tel:1999,1875"));
  const c = run(["dementia_dx", "home_care", "day_care"]);
  ok("待辦裡也有確診服務：仍是第一步，不重複出現在其他步驟", keys(c) === "dx,ltc" && c.steps().filter((s) => s.text.includes("失智症確診")).length === 0 && c.steps().filter((s) => s.text.includes("1999 轉 1875")).length === 1, keys(c));
  ok("先加確診服務再加長照服務，順序也是失智排第一", (() => { const x = boot(); fill(x, { topics: ["白天有人照顧"], dx: "suspect" }); add(x, ["home_care", "dementia_dx"]); return keys(x) === "dx,ltc"; })());
  const n = boot(); fill(n, { topics: ["預防走失", "其他"], dx: "confirmed" }); add(n, ["fingerprint", "dementia_dx"]);
  ok("答「已確診」：確診服務當一般電話服務，沒有「先確認是否失智」", !n.steps().some((s) => s.key === "dx") && n.steps()[0].key === "phone" && n.steps()[0].title === "打電話辦理：預防走失：指紋捺印、失智症確診、共照中心與據點");
  const e = boot(); fill(e, { topics: ["白天有人照顧"], dx: "suspect" });
  ok("答「懷疑」但待辦是空的：沒有步驟", !e.$("plan"));
}

// 5. 電話與現場分組
{
  const b = boot(); b.browse();
  add(b, ["bracelet", "fingerprint", "gps", "special_allowance", "dementia_dx", "disability_cert", "home_medical"]);
  const st = b.steps();
  ok("依申請方式分成 線上、電話、現場或郵寄、其他，各一步，順序固定", keys(b) === "online,phone,onsite,other", keys(b));
  const T = Object.fromEntries(st.map((s) => [s.key, s]));
  ok("電話一步：指紋捺印、失智症確診（懷疑沒選，當一般電話服務）", T.phone.title === "打電話辦理：預防走失：指紋捺印、失智症確診、共照中心與據點", T.phone.title);
  ok("現場或郵寄一步：愛的手鍊、衛星定位、身心障礙證明（有郵寄的，所以寫「現場或郵寄」）", T.onsite.title === "到現場或郵寄辦理：預防走失：愛的手鍊、預防走失：衛星定位、身心障礙證明與補助", T.onsite.title);
  const blk = (s, id) => s.el.querySelector(`.plan-blocks > li[data-id="${id}"]`).textContent.replace(/\s+/g, " ");
  ok("愛的手鍊：寫去哪裡（長安西路 205 號 2 樓）、要準備（身分證影本、申請書…）、電話、誰會聯絡你", /去哪裡：臺北市大同區長安西路 205 號 2 樓/.test(blk(T.onsite, "bracelet")) && /要準備：使用人身分證正反面影本、申請書、身心障礙證明、醫師診斷書或走失紀錄、三位聯絡人的電話與地址/.test(blk(T.onsite, "bracelet")) && blk(T.onsite, "bracelet").includes("02-2597-1700") && blk(T.onsite, "bracelet").includes("誰會聯絡你：老人福利推動聯盟"), blk(T.onsite, "bracelet"));
  ok("身心障礙證明：去哪裡（區公所社會課）、要準備（申請書、身分證影本、印章、照片）", blk(T.onsite, "disability_cert").includes("去哪裡：任一區公所社會課") && blk(T.onsite, "disability_cert").includes("要準備：申請書、身分證正背面影本、印章（未攜帶可簽名）、3 個月內 1 吋半身照 3 張"));
  ok("特別照顧津貼（線上、不需長照等級）自成「線上辦理」一步，附 service.taipei 連結與要準備的文件", T.online.title === "線上辦理：中低收入老人特別照顧津貼" && [...T.online.el.querySelectorAll("a")].some((a) => a.getAttribute("href") === "https://service.taipei") && T.online.text.includes("要準備：照顧者與受照顧者身分證正反面影本、ADL 評估證明、照顧者郵局存摺封面影本"));
  ok("沒有申請管道資料的到宅醫療，歸在「其他服務」，只寫檔內有的說明與誰會聯絡你", T.other.title === "其他服務：到宅醫療" && T.other.text.includes("誰會聯絡你：醫師與護理師") && !/待確認|未確認/.test(T.other.text));
  ok("沒有長照等級服務時，不出現長照申請那一步", !st.some((s) => s.key === "ltc"));
  const g = boot(); g.browse(); add(g, ["gps"]);
  ok("只有不能郵寄的現場服務時，標題寫「到現場辦理」", g.steps()[0].title === "到現場辦理：預防走失：衛星定位");
  // 時限：只有官方有寫的才出現
  ok("沒有官方時限的步驟不寫時間（電話、現場、線上、其他各步都沒有「小時」「天內」）", st.every((s) => !/小時|天內|日內/.test(s.text)), st.filter((s) => /小時|天內|日內/.test(s.text)).map((s) => s.key).join());
}

// 6. 每一步都寫誰會聯絡你
{
  const b = boot(); fill(b, { topics: ["白天有人照顧", "經濟補助"], ltc: "none", day: "none", dx: "suspect" });
  add(b, ["dementia_dx", "home_care", "day_care", "family_care", "foreign_carer", "special_allowance"]);
  printPlan("範例 1：白天有人照顧＋還沒有長照等級＋懷疑失智，待辦＝列表上全部服務", b);
  const st = b.steps();
  ok("範例 1 的步驟：失智→長照申請→線上→現場或郵寄", keys(b) === "dx,ltc,online,onsite", keys(b));
  ok("每一步都有「誰會聯絡你」（含每個分組裡的每一項）", st.every((s) => s.text.includes("誰會聯絡你")) && [...b.d.querySelectorAll("#plan .plan-blocks > li")].every((li) => li.textContent.includes("誰會聯絡你")));
  ok("家庭托顧要先打電話參訪：長照申請那步另列一行「家庭托顧」的做法與電話 02-2893-0563", st[1].text.includes("家庭托顧：先打電話給臺北市社會局的受託單位，安排參訪托顧家庭。") && st[1].text.includes("02-2893-0563"));
  ok("步驟編號是 1、2、3…的有序清單（ol）", b.d.querySelectorAll("ol#plan > li.plan-step").length === 4 && /counter\(step\)/.test(html));
  // 範例 1 的另一種：待辦只有三項白天服務
  const c = boot(); fill(c, { topics: ["白天有人照顧"], ltc: "none", day: "none", dx: "suspect" }); add(c, ["day_care", "family_care", "home_care"]);
  printPlan("範例 1（白天三項）", c);
  // 移除長照（整組），步驟跟著變
  c.toggleLtc();
  ok("移除長照：待辦只有長照時，移除後待辦是空的、沒有步驟", !c.$("plan") && !!c.$("list-empty"), keys(c));
}

// 7. 傳給家人：整份步驟
{
  const b = boot(); fill(b, { topics: ["白天有人照顧", "經濟補助"], ltc: "none", day: "none", dx: "suspect" });
  add(b, ["dementia_dx", "home_care", "day_care", "family_care", "foreign_carer", "special_allowance"]);
  const st = b.steps();
  const txt = b.share();
  console.log("  【傳給家人的文字】\n" + txt.split("\n").map((x) => "   " + x).join("\n"));
  ok("按分享鈕（沒有系統分享時叫「複製內容給家人」），文字出現在下方文字框", b.shareBtn().textContent === "複製內容給家人" && b.$("share-text").readOnly && b.$("share-text").value === txt);
  ok("文字開頭寫幾項服務、共幾步", txt.startsWith(`我整理了臺北市的 6 項照顧服務，辦理步驟共 ${st.length} 步：`));
  ok("每一步的標題都在文字裡，依序是「第 N 步　標題」", st.every((s, i) => txt.includes(`第 ${i + 1} 步　${s.title}\n`)) && st.map((s, i) => txt.indexOf(`第 ${i + 1} 步　`)).every((p, i, a) => p >= 0 && (i === 0 || p > a[i - 1])));
  const lines = [...b.d.querySelectorAll("#plan .plan-lines > li, #plan .plan-blocks ul > li")].map(asShared);
  const flat = txt.replace(/\s+/g, " ");
  ok("畫面上每一行（共 " + lines.length + " 行）內容都出現在傳出去的文字裡", lines.every((l) => flat.includes(l.replace("：", "：").trim())), lines.filter((l) => !flat.includes(l)).join(" / "));
  ok("文字含長照申請網址與 1966、24 小時內來電", txt.includes(LTC_APPLY) && txt.includes("1966") && txt.includes("照管專員一般在 24 小時內來電"));
  ok("文字結尾列出每項服務的資料來源網址", ["dementia_dx", "home_care", "day_care", "family_care", "foreign_carer", "special_allowance"].every((id) => txt.includes(b.SVCS.find((s) => s.id === id).city.taipei.src)));
  ok("文字沒有「待確認」「未確認」與禁用詞", !/待確認|未確認|請自行確認|核定|登記|主管機關|台北市/.test(txt));
  b.toggleLtc();
  const had = !!b.$("share-text");
  ok("移除長照後，傳給家人的文字框收起，重按會拿到新內容（沒有長照申請那步）", had === false && (() => { const t = b.share(); return !t.includes("提出一次長照申請") && !t.includes("「居家服務」") && t.includes("我整理了臺北市的 3 項照顧服務"); })());
  b.toggle("home_care");
  const t1 = b.share();
  b.edit("ltc"); b.opt("ltc", "have"); b.editDone();
  ok("文字框開著時改答案，文字同步更新（「聯絡你的個管師」）", b.$("share-text").value.includes("聯絡你的個管師，加入：") && b.$("share-text").value !== t1);
}

// 8. 沒有執行錯誤、沒有儲存
{
  const b = boot(); fill(b, { topics: ["白天有人照顧", "預防走失"], ltc: "have", dx: "suspect" }); add(b, ["home_care", "dementia_dx", "gps"]); b.share();
  ok("沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
  ok("沒有寫入 localStorage、sessionStorage、cookie", b.w.localStorage.length === 0 && b.w.sessionStorage.length === 0 && b.d.cookie === "");
}
finish();
