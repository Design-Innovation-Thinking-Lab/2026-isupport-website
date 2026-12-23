// 雙北申請表「服務種類」勾選格（FORM_BOX）的檢查。
// 新北選項原文以 11/07 存的網頁原始碼為準；臺北以 11/04 快照為準。
import fs from "node:fs";
import { boot, walk, ok, finish, html } from "./lib.mjs";

const ntSrc = fs.readFileSync(new URL("./fixtures/ntpc_ltc_apply_Ac124014_2026-11-07.html", import.meta.url), "utf8");
// 臺北快照複製自 feat/ai-resource-collection 的 data/collection/snapshots/s_tp_apply/526d2cfb….txt
const tpSrc = fs.readFileSync(new URL("./fixtures/tp_ltc_apply_s_tp_apply_2026-11-04.txt", import.meta.url), "utf8");

// 2. FORM_BOX 的選項都是申請表原文
{
  const m = html.match(/const FORM_BOX = (\{[\s\S]*?\n\});/);
  const FB = Function("return " + m[1])();
  const nt = [...new Set(Object.values(FB.newtaipei).flat())], tp = [...new Set(Object.values(FB.taipei).flat())];
  ok("新北每個勾選格都出現在新北申請表原始碼：" + nt.join("、"), nt.every((x) => ntSrc.includes(x)));
  ok("臺北每個勾選格都出現在臺北申請表快照：" + tp.join("、"), tp.every((x) => tpSrc.includes(x)));
  ok("新北居家、日照、家托是同一格", new Set([FB.newtaipei.home_care[0], FB.newtaipei.day_care[0], FB.newtaipei.family_care[0]]).size === 1);
}

// 3. 結果頁（第 8 列）「怎麼做」：依縣市列出申請表要勾的格子（2026-11-08 起取代行動計畫的「申請表勾選」）
function howFor(city) {
  const { b } = walk(boot(), { stage: "none", dx: "confirmed", life: "most", inpatient: "no", city });
  return { b, text: b.$("r-how").textContent };
}
{
  const { b, text } = howFor("taipei");
  ok("臺北：結果頁寫「申請表要勾的格子」，列出六項長照服務的格子", /申請表要勾的格子/.test(text) && ["居家服務", "日間照顧服務", "家庭托顧服務", "喘息服務", "交通接送服務", "輔具及居家無障礙改善服務"].every((x) => text.includes("「" + x + "」")));
  ok("臺北：說明勾選只是想要的服務，實際由評估與照顧計畫決定", /勾的是想要的服務，實際能用哪些，由照管專員(（[^）]*）)?評估、個管師(（[^）]*）)?排照顧計畫決定/.test(text));
  ok("臺北：沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}
{
  const { b, text } = howFor("newtaipei");
  const box = "「照顧服務(居家服務/日間照顧/家庭托顧)」";
  ok("新北：勾選格是照顧服務、喘息服務、交通接送、輔具服務、居家無障礙環境改善，照顧服務只列一次", text.includes(box) && text.split(box).length === 2 && ["喘息服務", "交通接送", "輔具服務", "居家無障礙環境改善"].every((x) => text.includes("「" + x + "」")));
  ok("新北：沒有執行錯誤", b.errors.length === 0, b.errors.join("/"));
}

// 4. 新北居家、日照、家托的申請步驟寫申請表上的那一格
{
  const b = boot();
  const nt = (id) => b.SVCS.find((s) => s.id === id).city.newtaipei.step1;
  ok("新北居家、日照、家托的 step1 都寫選「照顧服務(居家服務/日間照顧/家庭托顧)」", ["home_care", "day_care", "family_care"].every((id) => nt(id).includes("服務種類選「照顧服務(居家服務/日間照顧/家庭托顧)」")));
  ok("新北交通接送 step1 寫選「交通接送」；長照輔具寫「輔具服務」「居家無障礙環境改善」", nt("transport").includes("服務種類選「交通接送」") && nt("aids_ltc").includes("「輔具服務」「居家無障礙環境改善」"));
}
finish();
