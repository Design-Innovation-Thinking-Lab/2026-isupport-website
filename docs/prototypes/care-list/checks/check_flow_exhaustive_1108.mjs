// 窮舉檢查：列舉第 1～5 題所有答案組合（含跳過、第 5 題複選），依出現條件剪枝，
// 確認 resolveResult 每組恰好落到結果表的一列、沒有組合落空；另抽 10 組用 jsdom 點選走一遍，確認畫面結果與函式一致。
// 規格正本：FEATURE-MAP.md 第 1 節「題目」「不確定與跳過」「結果表」。
// 下面的 PRED 是照結果表「路徑」欄逐列寫的條件，不呼叫原型裡的任何函式，用來和 resolveResult 對照。
import { boot, walk, R, ok, finish } from "./lib.mjs";

const SKIP = ""; // 單選題跳過；複選題跳過是空陣列
/* 跳過視為不確定（規格「不確定與跳過」）：第 1 題照「還沒申請」、第 2 題照「懷疑」、第 3 題照「需要幫忙但不確定」 */
const stageOf = (v) => (v === "cm" ? "cm" : v === "waiting" ? "waiting" : "none");
const dxOf = (v) => (v === "confirmed" ? "confirmed" : v === "none" ? "none" : "suspect");
const lifeOf = (v) => (v === "rarely" ? "rarely" : v === "unsure" || v === SKIP ? "unsure" : "need");
const elderOf = (el) => { const id = ["age65", "indigenous", "cert"].some((x) => el.includes(x)); return id ? "id" : el.includes("unsure") || !el.includes("none") ? "unsure" : "none"; };

const PRED = {
  1: (a) => stageOf(a.stage) === "cm",
  2: (a) => stageOf(a.stage) === "waiting",
  3: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "confirmed",
  4: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "suspect",
  5: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "rarely" && dxOf(a.dx) === "none",
  6: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) !== "rarely" && a.inpatient === "yes",
  7: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "unsure" && a.inpatient === "no",
  8: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "confirmed",
  9: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed" && elderOf(a.elder) === "id",
  10: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "suspect" && elderOf(a.elder) === "none",
  11: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) === "none" && elderOf(a.elder) === "none",
  12: (a) => stageOf(a.stage) === "none" && lifeOf(a.life) === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed" && elderOf(a.elder) === "unsure",
};
/* 照規格寫出會出現哪些題目 */
const askedOf = (a) => {
  const s = stageOf(a.stage);
  if (s === "cm") return ["stage"];
  if (s === "waiting") return ["stage", "city"];
  const q = ["stage", "dx", "life"], L = lifeOf(a.life);
  if (L !== "rarely") { q.push("inpatient"); if (L === "need" && a.inpatient === "no" && dxOf(a.dx) !== "confirmed") q.push("elder"); }
  q.push("city");
  return q;
};

const subsets = (arr) => arr.reduce((acc, x) => acc.concat(acc.map((s) => s.concat(x))), [[]]);
const ELDER_ALL = ["age65", "indigenous", "cert", "none", "unsure"];
/* 畫面上選得到的第 5 題答案：三種身分可複選（含全不選＝跳過），「都不是」「不確定」單獨選 */
const ELDER_UI = subsets(["age65", "indigenous", "cert"]).concat([["none"], ["unsure"]]);
const STAGES = ["none", "waiting", "cm", "unsure", SKIP], DXS = ["confirmed", "suspect", "unsure", "none", SKIP], LIVES = ["most", "some", "rarely", "unsure", SKIP];

/* 窮舉：每個答案組合只算一次（沒問到的題目收成 undefined，避免重複計算） */
const combos = new Map();
for (const stage of STAGES) for (const dx of DXS) for (const life of LIVES) for (const inpatient of ["yes", "no"]) for (const elder of ELDER_UI) {
  const raw = { stage, dx, life, inpatient, elder };
  const q = askedOf(raw), a = { stage, dx: q.includes("dx") ? dx : undefined, life: q.includes("life") ? life : undefined, inpatient: q.includes("inpatient") ? inpatient : undefined, elder: q.includes("elder") ? elder : undefined };
  combos.set(JSON.stringify(a), a);
}
const list = [...combos.values()];
const w = boot().w;
const resolve = w.eval("resolveResult"), seqFor = w.eval("seqFor");

const hits = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 0]));
const bad = [];
for (const a of list) {
  const matched = Object.keys(PRED).filter((k) => PRED[k]({ ...a, elder: a.elder || [] }));
  const got = resolve(a);
  if (matched.length !== 1 || Number(matched[0]) !== got || !Number.isInteger(got) || got < 1 || got > 12) bad.push({ a, matched, got });
  else hits[got]++;
}
console.log("窮舉組合數（依出現條件剪枝）：" + list.length);
console.log("各列命中組合數：" + Object.entries(hits).map(([k, v]) => `第${k}列=${v}`).join("，"));
ok("每組答案恰好落到結果表的一列，沒有組合落空、沒有落到兩列", bad.length === 0, bad.length ? JSON.stringify(bad[0]) : `共 ${list.length} 組`);
ok("12 列每一列都至少有一組答案會走到", Object.values(hits).every((v) => v > 0));
ok("各列命中數加總等於組合數", Object.values(hits).reduce((s, v) => s + v, 0) === list.length);
const askBad = list.filter((a) => JSON.stringify(seqFor(a)) !== JSON.stringify(askedOf(a)));
ok("每題只在規格條件成立時出現（seqFor 與規格逐組一致）", askBad.length === 0, askBad.length ? JSON.stringify(askBad[0]) : "");

/* 第 5 題複選的 32 種原始組合（含畫面選不到的，例如「都不是」加「不確定」）：條件成立時 resolveResult 仍然只落到一列 */
let rawBad = 0, rawN = 0;
for (const elder of subsets(ELDER_ALL)) for (const dx of DXS) for (const life of ["most", "some"]) {
  rawN++;
  const a = { stage: "none", dx, life, inpatient: "no", elder }, m = Object.keys(PRED).filter((k) => PRED[k](a));
  if (m.length !== 1 || Number(m[0]) !== resolve(a)) rawBad++;
}
ok("第 5 題 32 種複選組合（含畫面選不到的）也只落到一列", rawBad === 0, `${rawN} 組`);

/* 沒有答案物件（全部 undefined）也不當掉，落到第 7 或 4 以外的任一列都算有效 */
ok("答案是空物件時 resolveResult 仍回傳 1～12", Number.isInteger(resolve({})) && resolve({}) >= 1 && resolve({}) <= 12);

/* 抽 10 組用 jsdom 點選走一遍：畫面結果、主標題與函式、規格一致。依列號分散抽，保證 10 組涵蓋不同的列 */
const byRow = {};
for (const a of list) (byRow[resolve(a)] ||= []).push(a);
const picks = [];
for (let r = 1; r <= 12 && picks.length < 10; r++) { const arr = byRow[r]; if (!arr) continue; picks.push(arr[(r * 7) % arr.length]); }
while (picks.length < 10) picks.push(list[(picks.length * 97) % list.length]);
const TITLES = { 1: "直接聯絡你的個管師", 2: "已提出申請，準備接受到府評估", 3: "先聯絡附近的失智據點", 4: "先聯絡附近的失智共照中心", 5: "長照可能還不是最優先的事", 6: "出院準備小組", 7: "資料不足，先打 1966 確認", 8: "可以先提出長照申請", 9: "可以先提出長照申請", 10: "完成診斷", 11: "目前缺少申請身分條件", 12: "資料不足，先打 1966 確認" };
let i = 0;
for (const a of picks) {
  i++;
  const b = boot(), skip = [];
  const ans = { stage: a.stage === SKIP ? undefined : a.stage, city: i % 2 ? "taipei" : "newtaipei" };
  if (a.stage === SKIP) skip.push("stage");
  for (const q of ["dx", "life"]) { if (a[q] === undefined) continue; if (a[q] === SKIP) skip.push(q); else ans[q] = a[q]; }
  if (a.inpatient) ans.inpatient = a.inpatient;
  if (a.elder) { if (a.elder.length) ans.elder = a.elder; else skip.push("elder"); }
  if (needsDistrict(ans, w)) ans.district = ans.city === "taipei" ? "大安區" : "板橋區";
  ans.skip = skip;
  const { asked } = walk(b, ans), r = R(b), exp = resolve(a);
  ok(`抽樣 ${i}：${JSON.stringify(a)} → 畫面第 ${r.row} 列，函式第 ${exp} 列，標題含「${TITLES[exp]}」`,
    r.row === exp && (r.title || "").includes(TITLES[exp]) && JSON.stringify(asked) === JSON.stringify(askedOf(a)));
}
function needsDistrict(ans, win) { return win.eval("needsDistrict")(ans); }

finish();
