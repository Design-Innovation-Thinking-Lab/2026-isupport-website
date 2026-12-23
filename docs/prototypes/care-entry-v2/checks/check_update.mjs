// 檢查 4-5：補答。結果頁的「補答」改了答案後重算結果，並顯示「結果已依新答案更新」。
import { boot, walk, R, ok, finish, onePrimary } from "./lib.mjs";

const BANNER = "結果已依新答案更新";

/* (a) 跳過「確診狀況」→ 補答成已確診：第 9 列變第 8 列 */
{
  const b = boot();
  walk(b, { stage: "none", life: "most", inpatient: "no", elder: ["age65"], city: "taipei", skip: ["dx"] });
  let r = R(b);
  ok("跳過確診狀況：落在第 9 列（初步符合身分），第一次看結果沒有更新提示", r.row === 9 && r.updated === null);
  ok("摘要顯示「確診狀況：未回答」與「補答」按鈕", r.summary.includes("確診狀況：未回答") && !!b.find("[data-act='edit'][data-q='dx']", "補答"));
  const lead9 = r.lead;
  b.act("edit", { q: "dx" });
  ok("按「補答」：回到確診狀況那一題", b.screen() === "q" && b.state().step === "dx");
  b.opt("dx", "confirmed");
  ok("補答題的主要按鈕是「看結果」（後面沒有新的題目）", b.primaries()[0].textContent.trim() === "看結果");
  b.act("next");
  r = R(b);
  ok("補答完直接回結果頁，重算成第 8 列（已確診）", b.screen() === "result" && r.row === 8 && r.lead !== lead9 && r.lead.includes("已確診"), r.lead);
  ok(`結果頁顯示「${BANNER}」`, r.updated === BANNER);
  ok("摘要改成「已確診失智」，不再有補答按鈕", r.summary.includes("已確診失智") && !b.find("[data-act='edit']"));
  onePrimary(b, "補答後的結果頁");
  b.act("share-open"); b.act("back");
  ok("離開結果頁再回來：更新提示已經消失（不會一直掛著）", R(b).updated === null);
}
/* (b) 補答後出現新的題目：跳過日常生活 → 補答成「幾乎不用」→ 第 7 列變第 4 列，要補問行政區 */
{
  const b = boot();
  walk(b, { stage: "none", dx: "suspect", inpatient: "no", city: "taipei", skip: ["life"] });
  ok("跳過日常生活：落在第 7 列（資料不足）", R(b).row === 7);
  b.act("edit", { q: "life" });
  b.opt("life", "rarely"); b.act("next");
  ok("補答成「幾乎不用」：結果變成共照中心，需要行政區，所以先補問居住地", b.screen() === "q" && b.state().step === "city" && !!b.$("pl-district"));
  b.select("pl-district", "文山區"); b.act("next");
  const r = R(b);
  ok("補問完行政區：第 4 列，附近的共照中心（文山區），並顯示更新提示", r.row === 4 && r.near.includes("文山區") && r.updated === BANNER);
}
/* (c) 修改回答（從第一題重來）也會提示 */
{
  const b = boot();
  walk(b, { stage: "none", dx: "none", life: "rarely", city: "taipei" });
  ok("沒有懷疑失智、生活自理：第 5 列", R(b).row === 5);
  b.act("edit-all");
  ok("按「修改回答」回到第 1 題，先前答案還在", b.state().step === "stage" && b.isOn("stage", "none"));
  b.act("next"); b.opt("dx", "confirmed");
  b.act("next"); b.act("next");
  for (let i = 0; i < 4 && b.screen() === "q"; i++) { if (b.state().step === "city") b.place("taipei", "大安區"); b.act("next"); }
  const r = R(b);
  ok("改成已確診後重算：第 3 列，並顯示更新提示", b.screen() === "result" && r.row === 3 && r.updated === BANNER, "row " + r.row);
}
/* (d) 補答途中按上一題離開：沒有改答案，不顯示更新 */
{
  const b = boot();
  walk(b, { stage: "none", life: "most", inpatient: "no", elder: ["age65"], city: "taipei", skip: ["dx"] });
  b.act("edit", { q: "dx" });
  b.act("prev");
  ok("補答途中按「上一題」：先回前一題，不顯示更新提示", b.screen() === "q" && b.state().step === "stage");
  b.act("prev");
  ok("再按上一題回到結果頁，沒有更新提示", b.screen() === "result" && R(b).updated === null);
}
finish();
