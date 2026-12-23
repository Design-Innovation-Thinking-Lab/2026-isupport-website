// 檢查 4-4：返回。每一題都有「上一題」；目標頁與結果頁都能回首頁；第一題的上一題回到進來的地方。
import { boot, walk, ok, finish, onePrimary } from "./lib.mjs";

/* 每一題都有「上一題」，按了回到前一題，答案還在 */
{
  const b = boot();
  b.act("start-flow");
  const asked = [];
  const ans = { stage: "none", dx: "suspect", life: "most", inpatient: "no" };
  for (let g = 0; g < 8 && b.screen() === "q"; g++) {
    const q = b.state().step; asked.push(q);
    ok(`第 ${asked.length} 題（${q}）有「上一題」按鈕`, !!b.find("[data-act='prev']", "上一題"));
    if (q === "elder") { b.opt("elder", "age65"); b.act("next"); }
    else if (q === "city") { b.place("taipei"); b.act("next"); }
    else { b.opt(q, ans[q]); b.act("next"); }
  }
  ok("走過 stage、dx、life、inpatient、elder、city 六題", asked.join() === "stage,dx,life,inpatient,elder,city", asked.join());
}
{
  const b = boot();
  b.act("start-flow"); b.opt("stage", "none"); b.act("next"); b.opt("dx", "suspect"); b.act("next");
  ok("第 3 題前：目前在 life", b.state().step === "life");
  b.act("prev");
  ok("上一題：回到前一題 dx", b.state().step === "dx");
  ok("回到前一題後，先前選的答案還在", b.isOn("dx", "suspect"));
  b.act("prev");
  ok("再上一題：回到第 1 題 stage，答案還在", b.state().step === "stage" && b.isOn("stage", "none"));
}
/* 第一題的上一題回到進來的地方 */
{
  const h = boot();
  h.act("start-flow"); h.act("prev");
  ok("從首頁進入：第 1 題按上一題回到首頁", h.screen() === "home");
  const g = boot();
  g.go("G1"); g.click("[data-act='start-flow']"); g.act("prev");
  ok("從 G1 進入：第 1 題按上一題回到 G1", g.screen() === "G1");
}
/* 目標頁與結果頁都能回首頁 */
{
  for (const s of ["G1", "G2", "G3", "G4", "G5", "directory"]) {
    const b = boot();
    b.go(s);
    b.act("home");
    ok(`${s}：按「回首頁」回到首頁`, b.screen() === "home");
    const c = boot();
    c.go(s);
    c.act("back");
    ok(`${s}：按「回上一頁」回到首頁`, c.screen() === "home");
  }
  const r = boot();
  walk(r, { stage: "waiting", city: "taipei" });
  ok("結果頁有「回首頁」", !!r.find("[data-act='home']", "回首頁"));
  r.act("home");
  ok("結果頁按「回首頁」回到首頁", r.screen() === "home");
  const q = boot();
  q.act("start-flow");
  ok("判斷題也有「回首頁」", !!q.find("[data-act='home']", "回首頁"));
  /* 單項資源、分享頁 */
  const s = boot();
  s.go("directory"); s.go("resource", "home_care");
  s.act("back");
  ok("單項資源按「回上一頁」回到資源目錄", s.screen() === "directory");
  const sh = boot();
  walk(sh, { stage: "waiting", city: "taipei" }); sh.act("share-open"); sh.act("back");
  ok("分享頁按「回上一頁」回到結果頁", sh.screen() === "result");
  onePrimary(sh, "從分享頁回到結果頁");
}
finish();
