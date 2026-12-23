// 預防走失頁（/resources/goal/wandering）在 services.ts 手鍊、指紋捺印、衛星定位之外加的卡（研究者 2026-11-18 核准的追溯表第 20、22 項）。
// 官方原文逐字見 docs/查證表_目標頁改版項目_2026-11-18.md 第 10、12 項；guides.test.ts 逐句核對快照與數字。
// 新北沒有專寫給失智家屬的走失步驟頁，新北與其他縣市只放報案規定；照片、衣著準備清單只在臺北頁面，不放。
import type { GuideCite, GuideSection } from "./guides";

const TP_MISSING = "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=3A1DD3DFAA93DF59";
const NTPC_POLICE = "https://www.traffic.police.ntpc.gov.tw/cp-922-2067-27.html";
const MOI_MISSING = "https://glrs.moi.gov.tw/LawContent.aspx?id=GL000128";
const TP_CARE_SKILL = "https://dementia.gov.taipei/cp.aspx?n=CE18E38199718FAF";

const c = (url: string, ...qs: string[]): GuideCite[] => qs.map((q) => ({ url, q }));

export const WANDERING_GUIDE: readonly GuideSection[] = [
  {
    // 第 20 項：放在「可以先辦的事」上方
    id: "lost",
    title: "家人走失了",
    items: [
      {
        id: "lost-taipei",
        scope: "taipei",
        title: "臺北市：家人走失時",
        lines: [
          {
            text: "立即報案。失智者走失報案不需等待 24 小時，報案後務必拿到報案單。",
            cite: c(TP_MISSING, "步驟一：立即報案(失智者走失報案不需等待24小時，另提醒家屬報案後務必拿到報案單。)"),
          },
          {
            text: "失蹤老人協尋中心電話 (02)2597-1700。警察廣播電臺協尋專線 (02)2388-0066。",
            cite: c(TP_MISSING, "電話聯絡:(02)2597-1700", "警察廣播電臺協尋專線:(02)2388-0066"),
          },
        ],
        phones: [
          { n: "(02)2597-1700 失蹤老人協尋中心", tel: "0225971700", cite: { url: TP_MISSING, q: "電話聯絡:(02)2597-1700" } },
          { n: "(02)2388-0066 警察廣播電臺協尋專線", tel: "0223880066", cite: { url: TP_MISSING, q: "警察廣播電臺協尋專線:(02)2388-0066" } },
        ],
      },
      {
        id: "lost-report",
        scope: ["newtaipei", "other"],
        title: "向警察機關報案",
        lines: [
          {
            text: "警察機關對失蹤人口報案，不分本轄或他轄，都要立即受理，不得拒絕或推諉。",
            cite: [
              ...c(NTPC_POLICE, "警察機關對於失蹤人口報案，應不分本轄或他轄立即受理，不得拒絕或推諉，立即完成。"),
              ...c(MOI_MISSING, "警察機關對於失蹤人口報案，應不分本轄或他轄立即受理，不得拒絕或推諉。"),
            ],
          },
        ],
      },
    ],
  },
  {
    // 第 22 項：臺北「可以先辦的事」加一項；用官方詞「感應式門鈴」，攝影機查不到官方原文不加
    id: "home",
    title: "可以先辦的事",
    items: [
      {
        id: "home-prevent",
        scope: "taipei",
        title: "在家預防走失",
        lines: [
          {
            text: "可以加裝複雜的鎖、在門上掛畫或窗簾、加裝風鈴或感應式門鈴。",
            cite: c(TP_CARE_SKILL, "預防走失： 加裝複雜的鎖、以畫或窗簾掛於門上、加裝風鈴或感應式門鈴等。"),
          },
        ],
      },
    ],
  },
];
