// 檢查 4-1：empty 狀態。
// (a) 選了雙北以外的縣市 →「目前只收錄臺北市與新北市」＋撥 1966，主要動作改成撥 1966。
// (b) 新北沒有共照中心的行政區 → 照 care-list 現有寫法：撥 1966 詢問負責的共照中心。
import fs from "node:fs";
import { boot, ok, finish, onePrimary, sleep, CARE_LIST } from "./lib.mjs";

const MSG = "目前只收錄臺北市與新北市";
const isTel1966 = (el) => !!el && el.getAttribute("href") === "tel:1966";

/* (a) 每個要選縣市的畫面 */
for (const [screen, label] of [["G1", "找人來照顧長輩"], ["G3", "確認是不是失智"], ["G4", "錢與補助"], ["G5", "怕長輩走失"], ["directory", "全部照顧資源"]]) {
  const b = boot();
  b.go(screen);
  b.place("other");
  const empty = b.$("place-empty");
  ok(`${label}：選其他縣市，出現「${MSG}」`, !!empty && empty.textContent.includes(MSG));
  ok(`${label}：提示裡有撥 1966 的連結`, !!empty && [...empty.querySelectorAll("a")].some(isTel1966));
  if (screen !== "G1" && screen !== "G4" && screen !== "directory") ok(`${label}：主要動作改成撥打 1966`, isTel1966(b.primaries()[0]));
  onePrimary(b, `${label} 其他縣市`);
  b.place("taipei");
  ok(`${label}：改選臺北市後提示消失`, !b.$("place-empty"));
}

/* 判斷題的居住地題 */
{
  const b = boot();
  b.act("start-flow");
  b.opt("stage", "waiting"); b.act("next");
  ok("已申請在等評估：下一題是居住地", b.state().step === "city");
  b.place("other");
  ok("判斷題居住地：選其他縣市，出現提示與撥 1966", !!b.$("place-empty") && b.$("place-empty").textContent.includes(MSG));
  ok("判斷題居住地：主要動作改成撥打 1966，沒有「看結果」按鈕", isTel1966(b.primaries()[0]) && !b.find("[data-act='next']"));
  onePrimary(b, "判斷題居住地 其他縣市");
  ok("判斷題居住地：選了其他縣市時，答案裡沒有縣市（不會誤出結果）", b.state().ans.city === undefined);
  b.place("newtaipei");
  ok("改選新北市後可以看結果", !!b.find("[data-act='next']") && !b.find("[data-act='next']").disabled);
}

/* (b) 新北沒有共照中心的行政區：與 care-list 同一句 */
{
  const b = boot();
  const none = b.w.eval(`DISTRICTS.newtaipei.find((d) => !UNITS.newtaipei.cc.some((u) => u.district === d))`);
  const clText = fs.readFileSync(CARE_LIST, "utf8");
  ok("找得到新北沒有共照中心的行政區（用來測這個狀態）", !!none, String(none));
  ok("care-list 有這句寫法：名單裡這一區沒有共照中心，撥 1966 詢問負責的共照中心", clText.includes("名單裡這一區沒有共照中心，撥 1966 詢問負責的共照中心"));
  b.go("G3"); b.place("newtaipei", none);
  b.act("query");
  await sleep(120);
  const near = b.$("near-cc");
  ok(`新北${none}：寫「名單裡這一區沒有共照中心，撥 1966 詢問負責的共照中心」`, !!near && near.textContent.includes("名單裡這一區沒有共照中心，撥 1966 詢問負責的共照中心"), near && near.textContent.slice(0, 80));
  ok(`新北${none}：主要動作是撥打 1966，不是空白按鈕`, isTel1966(b.primaries()[0]) && b.primaries()[0].textContent.includes("1966"));
  onePrimary(b, "G3 新北沒有共照中心的行政區");
  /* 已確診時據點的寫法 */
  ok("新北：據點一併列出，寫「撥 1966 或共照中心詢問附近據點」", !!b.$("near-unit") && b.$("near-unit").textContent.includes("撥 1966 或共照中心詢問附近據點"));
  onePrimary(b, "G3 新北據點");
}
finish();
