// 錢與補助頁（/resources/goal/money）「其他補助」在 services.ts 四項之後加的卡（研究者 2026-11-18 核准的追溯表第 14、15、18 項）。
// 官方原文逐字見 docs/查證表_目標頁改版項目_2026-11-18.md 第 7、18 項；guides.test.ts 逐句核對快照與數字。
// 畫面不寫承辦人姓名。新北與其他縣市沒查的不加。
import { SUBSIDY_AFTER_MOVE_IN, SUBSIDY_AMOUNT_115 } from "./guide-residential";
import type { GuideCite, GuideSection } from "./guides";

const TP_LOAN_AIDS = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=F485CD2E54C15847";
const TP_EW_QUAL = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=EE2D3A7C1D46BE54";
const TP_EW_AMOUNT = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=E16F4AF301C201FC";
const TP_EW_DOCS = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=004E39EF1C41F6D9";
const TP_EW_DUE = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=9E59A43B89F8B416";
const TP_EW_FLOW = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=64523813AD1B99A4";

const c = (url: string, ...qs: string[]): GuideCite[] => qs.map((q) => ({ url, q }));

/** 卡片依序排在 services.ts 四項（特別照顧津貼、身心障礙證明、兩張輔具卡）後面；依縣市篩過再顯示。 */
export const MONEY_GUIDE: readonly GuideSection[] = [
  {
    id: "aid",
    title: "其他補助",
    items: [
      {
        // 第 15 項：放在兩張輔具卡後面，只限臺北市
        id: "loan-aids",
        scope: "taipei",
        title: "二手輔具免費借用",
        lines: [
          {
            text: "設籍臺北市、有短期輔具使用需求的人，可以免費借用二手輔具。",
            cite: c(TP_LOAN_AIDS, "本市二手輔具提供設籍臺北市且有短期輔具使用需求之市民免費借用。"),
          },
          {
            text: "每次借用 3 個月，期滿前可以續借 1 次，最長合計 6 個月。",
            cite: c(TP_LOAN_AIDS, "每次借用期限為3個月，期滿前得申請續借1次，最長合計6個月"),
          },
          {
            text: "可到「臺北市輔具資源整合資訊網」查庫存並線上預約，也可以洽各輔具中心。",
            cite: c(TP_LOAN_AIDS, "民眾可至「臺北市輔具資源整合資訊網」查詢二手輔具庫存並線上預約，亦可洽本市各輔具中心諮詢及預約。"),
          },
        ],
      },
      {
        // 第 14 項：三個縣市都顯示（內容全國通用），連到找人照顧頁「住進照顧機構」。
        // 兩句與找人照顧頁 res-subsidy 卡共用同一個物件（正本在 guide-residential.ts），文字用 res-subsidy 的原句
        id: "residential-subsidy",
        scope: "all",
        title: "住宿式機構補助",
        lines: [SUBSIDY_AFTER_MOVE_IN, SUBSIDY_AMOUNT_115],
        goto: { label: "看住進照顧機構的補助", href: "/resources/goal/care#care-stay" },
      },
      {
        // 第 18 項：只限臺北市；資格照官方三類寫（取代原「只限低收入戶與中低收入老人」的建議）
        id: "hospital-care-subsidy",
        scope: "taipei",
        title: "住院期間的臨時看護補助",
        lines: [
          {
            text: "住院期間須專人看護時，可以申請臨時看護補助。",
            cite: c(TP_EW_DOCS, "3.診斷證明書正本，其醫囑部分應載明申請人住院期間須專人看護及入出院時間。"),
          },
          {
            text: "資格有三類：臺北市列冊的低收入戶；符合臺北市中低收入老人生活津貼申請資格，或領有老人收容安置補助；社會局輔導中的個案，經社工評估確認需要專案協助。",
            cite: c(
              TP_EW_QUAL,
              "1.本市列冊之低收入戶。2.符合本市中低收入老人生活津貼申請資格或領有老人收容安置補助者。",
              "3.本局輔導中之個案(經社工員評估確認需要專案協助)。",
            ),
          },
          {
            text: "申請前先洽詢社會局所屬單位，評估補助與否及補助額度。",
            cite: c(TP_EW_QUAL, "註：申請人應先洽詢本局所屬單位評估補助與否及補助額度。"),
          },
          {
            text: "低收入戶或危機變故家庭，每日最高補助 1,800 元，年度最高 18 萬元。中低收入老人，每日最高補助 900 元，年度最高 9 萬元。",
            cite: c(
              TP_EW_AMOUNT,
              "1.低收入戶或危機變故家庭每日最高補助1,800元，年度最高補助金額為18萬元。中低收入老人每日最高補助900元，年度最高補助9萬元。",
            ),
          },
          {
            text: "申請時要附診斷證明書正本，醫囑要寫明住院期間須專人看護，以及入出院時間。",
            cite: c(TP_EW_DOCS, "3.診斷證明書正本，其醫囑部分應載明申請人住院期間須專人看護及入出院時間。"),
          },
          {
            text: "看護服務結束日起 3 個月內要提出申請，逾期不補助。",
            cite: c(TP_EW_DUE, "1.本補助應於照顧服務員提供看護服務結束日起三個月內提出申請，逾期不予補助。"),
          },
          {
            text: "住在社區或社會局平價住宅的人，向各區社會福利服務中心及平價住宅社工員辦公室申請。",
            cite: c(TP_EW_FLOW, "申請人居住於社區或本局平價住宅者，應向各區社會福利服務中心及平價住宅社工員辦公室提出申請。"),
          },
        ],
      },
    ],
  },
];
