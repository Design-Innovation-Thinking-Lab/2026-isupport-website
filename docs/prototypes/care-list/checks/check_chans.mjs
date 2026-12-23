// 申請方式徽章和說明一致（研究者 11-08：身障證明標「現場或郵寄」，說明卻有線上入口）。
// 規則：「怎麼申請」那句寫到的管道（線上／App、打電話／1966、臨櫃／親洽／郵寄／直接到）都要出現在徽章上；
// 先後步驟（先打電話再到現場）只算第一個管道，列在 SEQ。
import { boot, ok, finish, html } from "./lib.mjs";
const SEQ = new Set(["taipei/fingerprint", "taipei/family_care", "taipei/gps", "newtaipei/aids_ltc"]);
const KW = { online: /線上|App|網站/, phone: /打 ?1966|打 ?1999|電話(?!洽)|撥打|來電/, onsite: /臨櫃|親洽|郵寄|直接到|到任一區公所|到戶籍|到現場|現場申請/ };

for (const city of ["taipei", "newtaipei"]) {
  const b = boot();
  if (city === "newtaipei") b.d.querySelector('#f-city input[value="newtaipei"]').click();
  b.browse();
  const bad = [];
  for (const s of b.SVCS) {
    const c = s.city[city]; if (!c || !c.first || SEQ.has(city + "/" + s.id)) continue;
    const said = Object.keys(KW).filter((k) => KW[k].test(c.step1 || ""));
    const card = b.card(s.id);
    if (!card) continue; // 到宅醫療（臺北）、衛星定位（新北）依 FEATURE-MAP 不放進目錄
    const host = card.querySelector(".tag") ? card : card.closest(".ltc-bundle")?.querySelector(".ltc-head");
    const tags = [...(host || card).querySelectorAll(".tag")].map((x) => x.textContent).join("");
    const shown = { online: /線上/.test(tags), phone: /電話/.test(tags), onsite: /現場|郵寄/.test(tags) };
    const miss = said.filter((k) => !shown[k]);
    if (miss.length) bad.push(`${s.id}（說明寫 ${miss.join("、")}，徽章「${tags}」）`);
  }
  ok(`${city === "taipei" ? "臺北" : "新北"}：每項服務「怎麼申請」寫到的管道都標在徽章上`, bad.length === 0, bad.join("；"));
  ok(`${city === "taipei" ? "臺北" : "新北"}：沒有執行錯誤`, b.errors.length === 0, b.errors.join("/"));
}

// 臺北身障證明：徽章、說明都有線上入口
{
  const b = boot(); b.browse();
  const c = b.card("disability_cert");
  const tags = [...c.querySelectorAll(".tag")].map((x) => x.textContent);
  ok("臺北身障證明徽章：「現場或郵寄申請」＋「也可線上」", tags.join() === "現場或郵寄申請,也可線上", tags.join());
  ok("說明「怎麼申請」寫到線上，附社家署線上申請入口連結", /也可以線上用社家署身心障礙服務入口網申請/.test(c.textContent) && !!c.querySelector('.facts a[href="https://dpws.sfaa.gov.tw/online_apply.jsp"]'));
  ok("說明裡不再另列「也有線上入口」那一行（併進怎麼申請）", !c.textContent.includes("也有線上入口"));
}

// 新北長照：徽章三種管道都標（2026-11-08 起瀏覽全部照顧資源裡長照服務各是一張卡）
{
  const b = boot(); b.d.querySelector('#f-city input[value="newtaipei"]').click(); b.browse();
  const tags = [...b.card("home_care").querySelectorAll(".card-meta .tag")].map((x) => x.textContent);
  ok("新北居家服務卡徽章：線上申請、也可打電話、也可到現場", tags.join() === "線上申請,也可打電話,也可到現場", tags.join());
  b.tick("chan", "onsite");
  ok("新北篩「現場或郵寄」：長照服務也列出（可以親洽）", b.ids().includes("home_care"));
}
finish();
