// 判斷題的跳題與結果判定：純函式，不碰 window、sessionStorage。
// 邏輯逐行搬自 docs/prototypes/care-entry-v2/index.html 的 seqFor、stageNorm、dxNorm、lifeNorm、resolveResult、needsDistrict。
// 題目文字不在這裡；結果頁文字在 results.ts。
import type { Answers, DxAnswer, LifeAnswer, QuestionId, ResultId, StageAnswer } from "./types";

/** 第 5 題（長輩條件）勾了其中任何一種，就算屬於長照申請對象。 */
export const ID_PICK = ["age65", "indigenous", "cert"] as const;

/**
 * 哪些題目會出現（只看已經有的答案）。
 * 第 1 題一定問；已有個管師直接到結果；已申請在等評估只再問縣市；其餘（還沒申請、不確定、跳過）依序問確診、日常生活。
 * 第 4 題（住院）在日常生活不是「幾乎不用」時問；第 5 題（長輩條件）在需要幫忙、沒確診、沒住院時問。
 */
export function questionSequence(a: Answers = {}): QuestionId[] {
  const q: QuestionId[] = ["stage"];
  if (a.stage === "cm") return q;
  if (a.stage === "waiting") {
    q.push("city");
    return q;
  }
  q.push("dx", "life");
  if (a.life !== "rarely") {
    q.push("inpatient");
    if (a.inpatient === "no" && (a.life === "most" || a.life === "some") && a.dx !== "confirmed") q.push("elder");
  }
  q.push("city");
  return q;
}

/** 第 1 題：跳過與不確定都照「還沒申請」處理，回傳 unsure。 */
export const stageNorm = (a: Answers = {}): Exclude<StageAnswer, ""> =>
  a.stage === "none" || a.stage === "waiting" || a.stage === "cm" ? a.stage : "unsure";

/** 第 2 題：跳過與不確定都照「懷疑」處理。 */
export const dxNorm = (a: Answers = {}): "confirmed" | "none" | "suspect" => {
  const dx: DxAnswer | undefined = a.dx;
  return dx === "confirmed" ? "confirmed" : dx === "none" ? "none" : "suspect";
};

/** 第 3 題：跳過視為不確定。 */
export const lifeNorm = (a: Answers = {}): "most" | "some" | "rarely" | "unsure" => {
  const life: LifeAnswer | undefined = a.life;
  return life === "most" || life === "some" || life === "rarely" ? life : "unsure";
};

/**
 * 結果判定：回傳結果表的列號 1～12，每組答案只落到一列。
 * 跳過視為不確定：第 1 題照「還沒申請」；第 2 題照「懷疑」；第 3 題照「需要幫忙」問住院，沒住院直接到第 7 列；第 5 題不確定到第 12 列。
 * 第 4 題沒問到（日常生活答「幾乎不用」）時不影響結果；複選的第 5 題，只要勾了任何一種身分就算屬於申請對象。
 */
export function resolveResult(a: Answers = {}): ResultId {
  const stage = stageNorm(a);
  if (stage === "cm") return 1;
  if (stage === "waiting") return 2;
  const dx = dxNorm(a);
  const life = lifeNorm(a);
  if (life === "rarely") return dx === "confirmed" ? 3 : dx === "none" ? 5 : 4;
  if (a.inpatient === "yes") return 6;
  if (life === "unsure") return 7;
  if (dx === "confirmed") return 8;
  const el = Array.isArray(a.elder) ? a.elder : [];
  if (ID_PICK.some((x) => el.includes(x))) return 9;
  if (el.includes("unsure") || !el.includes("none")) return 12;
  return dx === "none" ? 11 : 10;
}

/** 結果是共照中心或據點（第 3、4、10 列）時，居住地題加問行政區。 */
export const needsDistrict = (a: Answers = {}): boolean => stageNorm(a) !== "cm" && [3, 4, 10].includes(resolveResult(a));
