// 12 個結果頁的文字：主標題、說明句、主要按鈕、「這算不算申請長照」那一句、怎麼做、下一步。
// 文字逐字取自 docs/prototypes/care-entry-v2/index.html 的 resultModel（含 applyHow、applyAfter、dxCodo、nearCta）。
// 縣市不同的欄位寫在 city 底下，蓋過同名的共用欄位；用 getResult(id, city) 取合併後的結果。
// 一句話裡夾著連結或要依單位而變的地方，拆成陣列，每一段文字都是原型裡的一整段，沒有改寫。
// 例外：第 6 列（家人正在住院）的說明句、主要按鈕、下一步第 1 步照 2026-11-18 追溯表改版，文字與出處在 revisions.ts。
import { REV } from "./revisions";
import { CITY, formBoxes, SERVICES, TEL_BACKUP } from "./services";
import { resolveResult, stageNorm } from "./flow";
import type { Answers, CityCode, ResolvedResult, ResultCodo, ResultCta, ResultEntry, ResultId, Text } from "./types";

const APPLY_LINK = { link: "ltcApply", label: "線上申請長照" } as const;

/** 按鈕下方一行：這個動作算不算申請長照（研究者 2026-11-08：原本的標題看不懂，改成直接一句）。 */
const SAY_APPLY = "打 1966 是詢問，不算申請長照。";
const AFTER_1966 = ["1966 說明後，由你決定要不要申請長照", "申請後，照管專員電訪、到家評估", "個管師和你討論照顧計畫，再連結服務單位"];
const AFTER_NOTE = "送出申請還不代表已經能用服務。";

const TEL_1966: ResultCta = { kind: "tel", label: "撥打 1966", tel: "1966" };

const TO_LAYER2: ResultCodo = {
  title: "也可以看：評估後可能討論的服務",
  body: "評估後可能討論的服務、補助試算與費用，在下方「更多資訊」。",
  button: { act: "open-layer2", label: "看可能討論的服務" },
};
const TO_BROWSE: ResultCodo = {
  title: "瀏覽其他資源",
  body: "照顧資源的全部目錄，可以依分類、申請方式篩選。",
  button: { act: "browse", label: "瀏覽其他資源" },
};

/** 打給附近第一家單位；這一區沒有單位時，改成撥各縣市的備援電話詢問。 */
function nearCta(unit: "據點" | "共照中心"): Record<CityCode, ResultCta> {
  const make = (city: CityCode): ResultCta => ({
    kind: "near",
    label: "打給" + unit,
    fallbackLabel: ["撥打 ", TEL_BACKUP[city].n, "，詢問附近的失智", unit],
    fallbackTel: TEL_BACKUP[city].tel,
  });
  return { taipei: make("taipei"), newtaipei: make("newtaipei") };
}
const nearByCity = (unit: "據點" | "共照中心"): Record<CityCode, { cta: ResultCta }> => {
  const c = nearCta(unit);
  return { taipei: { cta: c.taipei }, newtaipei: { cta: c.newtaipei } };
};

/**
 * 同時可以做：懷疑或不確定失智時，聯絡共照中心協助確診（第 6、7、9、12 列）。
 * 同一頁電話太多看不出先打哪支，所以只留一支並寫明順序；和主要按鈕同一支（新北第 7、12 列都是 1966）就不另列。
 * mainTel 是這一頁主要按鈕的電話。
 */
function dxCodo(city: CityCode, mainTel?: string): ResultCodo {
  const b = TEL_BACKUP[city];
  const title = "還沒確診的話：也可以聯絡失智共照中心";
  const base = "共照中心協助還沒確診的家人就醫診斷。";
  if (mainTel === b.tel) return { when: "dxSuspect", title, body: [base, "打 ", b.n, " 時，可以一起請專線人員介紹附近的共照中心。"] };
  const who = city === "taipei" ? "1999 轉 1875 是臺北市失智症服務網的單一窗口，會介紹附近的共照中心。" : "";
  return { when: "dxSuspect", title, body: [base, ...(who ? [who] : []), "這通電話不算申請長照。先做上面那一步，這支電話可以之後再打。"], tel: b };
}
const dxCodoByCity = (mainTel?: string): Record<CityCode, { codo: ResultCodo }> => ({
  taipei: { codo: dxCodo("taipei", mainTel) },
  newtaipei: { codo: dxCodo("newtaipei", mainTel) },
});

/** 長照線上申請區塊（第 8、9 列的怎麼做）。 */
function applyHow(city: CityCode): Text[] {
  const meta = CITY[city];
  const boxes = formBoxes(SERVICES.filter((s) => s.ltc === true).map((s) => s.id), city);
  const how: Text[] = [
    city === "taipei"
      ? [{ b: "線上申請" }, "：用上面的按鈕，填寫時要用 email。不方便上網，撥 1966 申請。"]
      : [{ b: "線上申請" }, "：用上面的按鈕，送出後有案件編號與查詢碼，查進度要用。不方便上網，撥 1966 或親洽", meta.walkIn, "申請。"],
    [{ b: "申請表要勾的格子" }, "：", ...boxes.map((b) => "「" + b + "」"), "。勾的是想要的服務，實際能用哪些，由照管專員評估、個管師排照顧計畫決定。"],
  ];
  if (meta.ltcPrep.length) how.push([{ b: "要準備" }, "：", ...meta.ltcPrep.flatMap((p, i) => (i ? ["；", p] : [p])), "。"]);
  return how;
}

/** 長照線上申請區塊（第 8、9 列的下一步）。 */
function applyAfter(city: CityCode): string[] {
  return [
    city === "taipei" ? "照管專員一般在 24 小時內來電" : "照管專員與你聯絡（雲端櫃檯寫處理期限 10 天）",
    "照管專員到家評估，核定長照等級",
    "個管師擬定照顧計畫，和你討論要用哪些服務",
    "服務單位與你聯絡，服務開始",
  ];
}
const applyByCity = (): Record<CityCode, { how: Text[]; after: string[] }> => ({
  taipei: { how: applyHow("taipei"), after: applyAfter("taipei") },
  newtaipei: { how: applyHow("newtaipei"), after: applyAfter("newtaipei") },
});

const APPLY_CTA: ResultCta = { kind: "url", label: "線上申請長照", to: "ltcApply" };

export const RESULTS: Record<ResultId, ResultEntry> = {
  1: {
    title: "直接聯絡你的個管師",
    lead: "想調整服務或增加項目，由個管師依照顧計畫安排。",
    cta: { kind: "anchor", label: "準備聯絡個管師", href: "#r-how" },
    how: ["先想好想調整什麼，例如洗澡的次數、白天去日照、需要喘息。", "可以問個管師：目前的照顧計畫有哪些服務、還能增加哪些項目。", "找不到個管師的聯絡方式時，撥 1966 詢問。"],
    applied: "不用重新申請長照。",
    after: ["個管師依照顧計畫評估，調整或增加服務", "個管師連結服務單位，由服務單位與你聯絡"],
    codo: TO_LAYER2,
  },
  2: {
    title: "已提出申請，準備接受到府評估",
    cta: { kind: "url", label: "查詢申辦進度", to: "ltcProgress" },
    applied: "已經申請了，不用再申請。",
    after: ["照管專員到家評估", "個管師和你討論照顧計畫，再連結服務單位", "服務單位與你聯絡，服務開始"],
    codo: { title: "同時可以做：撥 1966", body: "有疑問，或等不到照管專員來電，可以撥 1966 詢問。", tel: { n: "1966", tel: "1966" } },
    city: {
      taipei: {
        lead: ["已提出申請。臺北市一般案件，照管專員會在 24 小時內來電。", "評估時，把日常需要幫忙的地方說清楚。"],
        how: ["用申請時留的電話，等照管專員來電。", "評估時，把日常需要幫忙的地方說清楚，例如洗澡、穿衣、上廁所、走路、備餐、服藥、外出。", "想知道辦到哪裡，用上面的按鈕查詢申辦進度。"],
      },
      newtaipei: {
        lead: ["已提出申請，可以查詢申辦進度。", "評估時，把日常需要幫忙的地方說清楚。"],
        how: [
          "用申請時留的電話，等照管專員來電。",
          "評估時，把日常需要幫忙的地方說清楚，例如洗澡、穿衣、上廁所、走路、備餐、服藥、外出。",
          "新北市線上送出申請時有案件編號與查詢碼，查進度要用。",
          "想知道辦到哪裡，用上面的按鈕查詢申辦進度。",
        ],
      },
    },
  },
  3: {
    title: "先聯絡附近的失智據點",
    lead: "據點服務極輕度至輕度失智的家人，會再確認資格。",
    near: "unit",
    how: [
      "打電話給據點，說明家人已確診失智、目前日常生活大多能自理。",
      "據點會再確認是否符合服務對象。",
      ["以後洗澡、備餐、服藥或外出開始需要人幫忙，再", APPLY_LINK, "。"],
    ],
    applied: "打給據點不算申請長照。",
    after: ["據點確認資格，說明服務內容", "符合者開始使用據點的服務", "需要的協助變多時，申請長照，由照管專員到家評估"],
    city: nearByCity("據點"),
  },
  4: {
    title: "先聯絡附近的失智共照中心",
    lead: "還沒確診也可以聯絡，共照中心會協助完成就醫診斷。",
    near: "cc",
    how: ["打電話給共照中心，說明家人的狀況與你擔心的地方。", ["以後開始需要人幫忙，再", APPLY_LINK, "。"]],
    applied: "這通電話不算申請長照。",
    after: ["到醫院看診，由醫師確診", "共照中心後續追蹤", "開始需要人幫忙時，申請長照"],
    city: nearByCity("共照中心"),
  },
  5: {
    title: "從目前的回答看，長照可能還不是最優先的事",
    lead: "如果仍擔心，撥 1966 說明家人的狀況。",
    cta: TEL_1966,
    how: ["撥 1966，說明家人目前的狀況與你擔心的地方。"],
    applied: SAY_APPLY,
    after: AFTER_1966,
    codo: TO_BROWSE,
  },
  6: {
    title: "先請醫院的出院準備小組協助申請長照",
    lead: REV.hospitalLead.text,
    cta: { kind: "anchor", label: REV.hospitalCta.text, href: "#r-how" },
    how: ["住院時，請向醫院的出院準備小組詢問，或撥 1966。", "可以這樣開口：「我的家人預計出院，需要照顧協助，想請問出院準備小組能不能協助評估、申請長照。」"],
    applied: "由醫院協助提出長照申請。",
    after: [REV.hospitalAfter1.text, "照管中心評估後決定能用的長照服務", "出院後，個管師和你討論照顧計畫，再連結服務單位"],
    city: dxCodoByCity(),
  },
  7: {
    title: "資料不足，先打 1966 確認",
    lead: "還不確定家人需不需要幫忙，1966 專線人員可以說明怎麼辦。",
    cta: TEL_1966,
    how: ["撥 1966，說明家人目前的狀況，請專線人員說明下一步。"],
    applied: SAY_APPLY,
    after: AFTER_1966,
    city: dxCodoByCity("1966"),
  },
  8: {
    title: "可以先提出長照申請，等待到府評估",
    lead: "已確診失智症，符合申請長照的身分；能不能使用服務，由照管中心評估家人需要多少幫忙。",
    cta: APPLY_CTA,
    applied: "線上送出申請表，才算申請長照。",
    afterNote: AFTER_NOTE,
    city: applyByCity(),
  },
  9: {
    title: "可以先提出長照申請，等待到府評估",
    lead: "初步符合申請長照的身分；能不能使用、能用哪些服務，由照管中心評估。",
    cta: APPLY_CTA,
    applied: "線上送出申請表，才算申請長照。",
    afterNote: AFTER_NOTE,
    city: (() => {
      const base = applyByCity();
      const codo = dxCodoByCity();
      return { taipei: { ...base.taipei, ...codo.taipei }, newtaipei: { ...base.newtaipei, ...codo.newtaipei } };
    })(),
  },
  10: {
    title: "先聯絡失智共照中心，完成診斷",
    lead: "家人目前還不符合申請長照的身分；確診失智症後就符合，再由照管中心評估能不能使用服務。",
    near: "cc",
    how: ["打電話給共照中心，說明家人的狀況與你擔心的地方。", "共照中心會協助完成就醫診斷。", "確診失智症後，就符合申請長照的身分，可以再申請長照。"],
    applied: "這通電話不算申請長照。",
    after: ["到醫院看診，由醫師確診", "共照中心後續追蹤", "確診後申請長照，由照管專員到家評估"],
    city: nearByCity("共照中心"),
  },
  11: {
    title: "目前缺少申請身分條件，先打 1966 確認",
    lead: "由 1966 說明有沒有其他可以申請的方式。",
    cta: TEL_1966,
    how: ["撥 1966，說明家人的年齡、有沒有身心障礙證明，以及目前需要幫忙的地方。", "請專線人員說明有沒有其他可以申請的方式。"],
    applied: SAY_APPLY,
    after: ["1966 說明有沒有其他可以申請的方式", "符合申請身分後，才能提出長照申請"],
    codo: TO_BROWSE,
  },
  12: {
    title: "資料不足，先打 1966 確認",
    lead: "家人符不符合申請身分還不確定，1966 專線人員可以幫你確認。",
    cta: TEL_1966,
    how: ["撥 1966，說明家人的年齡、有沒有身心障礙證明，以及目前需要幫忙的地方。"],
    applied: SAY_APPLY,
    after: AFTER_1966,
    city: dxCodoByCity("1966"),
  },
};

/** 取某個縣市的結果頁：縣市不同的欄位蓋過共用欄位。codo 的 when 為 dxSuspect 時，要由呼叫端依 dxNorm 決定顯示與否。 */
export function getResult(id: ResultId, city: CityCode): ResolvedResult {
  const e = RESULTS[id];
  const c = (e.city && e.city[city]) || {};
  const cta = c.cta ?? e.cta;
  if (!cta) throw new Error("結果 " + id + " 沒有主要按鈕");
  return {
    id,
    title: e.title,
    lead: c.lead ?? e.lead ?? "",
    cta,
    near: e.near,
    how: c.how ?? e.how ?? [],
    applied: e.applied,
    after: c.after ?? e.after ?? [],
    afterNote: e.afterNote ?? "",
    codo: c.codo ?? e.codo,
  };
}

/** 一句話轉成純文字：粗體與連結只留文字。 */
export function textToPlain(t: Text): string {
  return typeof t === "string" ? t : t.map((p) => (typeof p === "string" ? p : "b" in p ? p.b : p.label)).join("");
}

/** 連結目標在這個縣市的網址。 */
export const linkHref = (city: CityCode, to: "ltcApply" | "ltcProgress"): string => CITY[city][to];

/** 第 1 題答「不確定」或跳過、結果是第 3 列以後時，結果加一句提醒。 */
export const UNSURE_NOTE: Text = ["如果可能已經申請過，", { link: "ltcProgress", label: "可以先查詢申辦進度" }, "。"];
export function showsUnsureNote(a: Answers, city: CityCode): boolean {
  return stageNorm(a) === "unsure" && resolveResult(a) >= 3 && !!CITY[city].ltcProgress;
}
