// 確認失智頁（/resources/goal/diagnosis）上方的說明卡：掛哪一科、簡易辨識問卷、家人不肯看醫生、關懷專線。
// 原文來源整理在 docs/pages/care-entry/sources_diagnosis_residential.md（題 A）。
// 臺北市政府網站（www.gov.taipei）上由臺北市立聯合醫院發布的常見問答，算官方出處（總監 2026-11-15 決定），出處名稱顯示「臺北市政府」。
// 新北市官方沒有找到科別說明、不肯就醫的建議：不放新北市的那兩類卡；全國的卡每個縣市都顯示。
import type { GuideCite, GuideLine, GuideSection } from "./guides";

const TP_DEPT = "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=C407F70076625DB6";
const TP_REFUSE = "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=CB773683A5733229";
const TP_DEMENTIA = "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE";
const N1966_DX = "https://1966.gov.tw/LTC/cp-6456-69825-207.html";
const GOV_TW_DX = "https://www.gov.tw/News_Content_26_855729";
const NTPC_WEDID = "https://wedid.ntpc.gov.tw/Governance/Detail/AXzxvdJZLRBy";
const NTPC_HOSPITAL = "https://www.missing.ntpc.gov.tw/w/missing/source_20120917251882227?id=20120917011830741";
const NTPC_CONTACT = "https://www.missing.ntpc.gov.tw/w/missing/contact";
const TPECH_FIRST = "https://tpech.gov.taipei/News_Content.aspx?n=FE839A417C34EB68&s=448D943C4EE55FA3";
const TPECH_REG = "https://tpech.gov.taipei/News_Content.aspx?n=16CD7930BD3BAA2D&sms=960CE2BE864E1189&s=BFDFD2C93965E1F9";

const c = (url: string, ...qs: string[]): GuideCite[] => qs.map((q) => ({ url, q }));

/** 「附近的失智共照中心」標題下的一句（追溯表第 1 項）：DiagnosisUnits 顯示，guides.test.ts 核對出處。 */
export const DX_UNITS_NOTE: GuideLine = {
  text: "共照中心可以協助診斷，也提供生活照顧與醫療照護的諮詢。",
  cite: c(
    GOV_TW_DX,
    "民眾可前往以下各縣市「失智症共同照護中心(以下簡稱共照中心)」進行診斷，尋求專業諮詢與協助。",
    "共照中心另提供失智症者生活照顧及醫療照護的諮詢服務，並視個案需求，安排轉介以協助獲取相關資源。",
  ),
};

/** 臺北市立聯合醫院各院區失智共照中心個管師電話（臺北市政府常見問答的表格，共 7 個院區）。 */
const REFUSE_PHONES = [
  { n: "中興院區 (02)2552-3234 轉 6358", tel: "0225523234,6358", q: "中興院區 (02)2552-3234#6358" },
  { n: "仁愛院區 (02)2709-3600 轉 3715", tel: "0227093600,3715", q: "仁愛院區 (02)2709-3600#3715" },
  { n: "忠孝院區 (02)2786-1288 轉 8910", tel: "0227861288,8910", q: "忠孝院區 (02)2786-1288#8910" },
  // 官方 115-12-17 更新：和平婦幼院區刪 #2313、陽明院區刪 #6265（官方出處監測 2026-12-19 兩週統計第 7 筆）
  { n: "和平婦幼院區 (02)2388-9595 轉 2311", tel: "0223889595,2311", q: "和平婦幼院區 (02)2388-9595#2311" },
  { n: "陽明院區 (02)2835-3456 轉 6376", tel: "0228353456,6376", q: "陽明院區 (02)2835-3456#6376" },
  { n: "松德院區 (02)2726-3141 轉 1238", tel: "0227263141,1238", q: "松德院區 (02)2726-3141#1238" },
  { n: "林森中醫昆明院區 (02)2591-6681 轉 1230", tel: "0225916681,1230", q: "林森中醫昆明院區 (02)2591-6681#1230" },
] as const;

export const DIAGNOSIS_GUIDE: readonly GuideSection[] = [
  {
    id: "which",
    title: "懷疑家人失智：先看哪一科、去哪裡診斷",
    items: [
      {
        id: "dx-dept",
        scope: "taipei",
        title: "臺北市：看神經內科或精神科",
        // 官方 115-12-17 改寫整段答案（官方出處監測 2026-12-19 兩週統計第 9 筆），下面三句照新寫法
        lines: [
          {
            text: "神經內科和精神科可以診斷失智症。",
            cite: c(TP_DEPT, "神經內科及精神科可以診斷失智症。"),
          },
          {
            text: "出現失智症前兆時，建議儘早到醫院檢查，早期發現、診斷及治療。",
            cite: c(TP_DEPT, "當失智症前兆出現時，建議儘早到醫院檢查，早期發現、診斷及治療。"),
          },
          {
            text: "可找家附近有提供失智症診斷的大型醫院，看神經內科、精神科或記憶門診。",
            cite: c(TP_DEPT, "您可以找您家附近大型醫院有提供失智症診斷的神經內科、精神科或是記憶門診。"),
          },
          // 追溯表第 3 項：只查到臺北市立聯合醫院的規定，官方寫的是報到時限，沒有「提前報到」
          {
            text: "臺北市立聯合醫院的初診可以預約掛號。",
            cite: c(TPECH_FIRST, "所有院區皆可受理初診預約掛號，並於當日門診時先至櫃檯完成初診報到手續。"),
          },
          {
            text: "就診當日，先到櫃檯完成初診報到。",
            cite: c(TPECH_FIRST, "所有院區皆可受理初診預約掛號，並於當日門診時先至櫃檯完成初診報到手續。"),
          },
          {
            text: "上午診 11 時 30 分前、下午診 16 時 30 分前、夜診 20 時前要報到。",
            cite: c(TPECH_REG, "上午診於11時30分前報到，下午診於16時30分前報到，夜診於20時前報到。"),
          },
        ],
        // 追溯表第 2 項：捲到同頁「附近的失智共照中心」並帶入縣市
        jump: { label: "找附近的失智共照中心", href: "#g-units" },
      },
      {
        id: "dx-quick",
        scope: "all",
        title: "先做失智症簡易辨識問卷，再決定要不要就醫",
        lines: [
          {
            text: "可用失智症簡易辨識問卷：在問項中任選 3 題，如果有 2 題無法回答，建議到醫療院所進一步檢查。",
            cite: c(N1966_DX, "可利用失智症簡易辨識問卷，在問項中任選3題，如果有2題無法回答，建議可到醫療院所進一步檢查。"),
          },
          {
            text: "發現家人有疑似失智前兆，請儘速就醫，由專業醫師診斷，並安排臨床失智評估量表（CDR）。",
            cite: c(
              N1966_DX,
              "如果發現長輩有疑似失智前兆，請儘速就醫，由專業醫師提供診斷與建議，並安排進行臨床失智評估量表(Clinical Dementia Rating)，及早確認",
            ),
          },
          {
            text: "還沒到長照需要等級的話，照管中心會協助轉介到失智症共同照護中心。",
            cite: c(N1966_DX, "如還未符合長照需要等級者，照管中心會協助轉介至失智症共同照護中心，提供個案服務。"),
          },
        ],
      },
      {
        id: "dx-cc",
        scope: "all",
        title: "家人有疑似失智的前兆，可以去失智共同照護中心",
        lines: [
          {
            text: "可前往各縣市「失智症共同照護中心」（共照中心）診斷，尋求專業諮詢與協助。",
            cite: c(
              GOV_TW_DX,
              "民眾可前往以下各縣市「失智症共同照護中心(以下簡稱共照中心)」進行診斷，尋求專業諮詢與協助。",
            ),
          },
          {
            text: "共照中心也提供生活照顧及醫療照護的諮詢，並視個案需求安排轉介。",
            cite: c(GOV_TW_DX, "共照中心另提供失智症者生活照顧及醫療照護的諮詢服務，並視個案需求，安排轉介以協助獲取相關資源。"),
          },
        ],
      },
      {
        id: "dx-tp-cc",
        scope: "taipei",
        title: "臺北市：共照中心與失智據點做什麼",
        lines: [
          {
            text: "共照中心協助未確診的疑似個案完成就醫診斷，並提供照顧技巧諮詢、轉介適合的資源。",
            cite: c(
              TP_DEMENTIA,
              "協助未確立診斷之疑似個案完成就醫診斷與醫療照護；提供失智症及照顧者照顧技巧諮詢服務、追蹤長照或醫療相關服務使用情形，及視個案及照顧者之需求輔導轉介適切資源接受服務等。",
            ),
          },
          {
            text: "失智社區服務據點提供極輕度至輕度失智者認知促進、緩和失智課程、安全看視及社會參與。",
            cite: c(TP_DEMENTIA, "提供極輕度至輕度失智者(或併有BPSD)之認知促進、緩和失智課程、安全看視及社會參與等服務"),
          },
          {
            text: "據點也為照顧者提供支持團體及照顧訓練課程。",
            cite: c(TP_DEMENTIA, "並針對失智者之照顧者，提供照顧者支持團體及照顧者照顧訓練課程。"),
          },
        ],
        phones: [
          {
            n: "1999 轉 1875",
            tel: "1999,1875",
            note: "外縣市請撥 02-2720-8889",
            cite: { url: TP_DEMENTIA, q: "單一窗口:1999(外縣市請撥02-2720-8889)轉1875" },
          },
        ],
      },
      {
        id: "dx-ntpc",
        scope: "newtaipei",
        title: "新北市：到共照中心檢查與診斷",
        lines: [
          {
            text: "新北市有 18 家確診醫院，其中 14 家是共照中心。",
            cite: c(NTPC_WEDID, "本市18家確診醫院，其中已有14家成為共照中心"),
          },
          {
            text: "可依就醫習慣，前往共照中心接受檢查及診斷。",
            cite: c(NTPC_WEDID, "民眾可依照就醫習慣，前往共照中心接受檢查及診斷"),
          },
          {
            text: "確診後由個管師後續追蹤，提供相關資源及協助。",
            cite: c(NTPC_WEDID, "確診後由個管師後續追蹤，提供相關資源及協助。"),
          },
        ],
        phones: [{ n: "1966 單一服務聯繫窗口", tel: "1966", cite: { url: NTPC_CONTACT, q: "單一服務聯繫窗口1966" } }],
        links: [{ label: "查看新北市失智確診醫院名單", url: NTPC_HOSPITAL }],
        jump: { label: "找附近的失智共照中心", href: "#g-units" },
      },
    ],
  },
  {
    id: "refuse",
    title: "家人不肯去看醫生",
    items: [
      {
        id: "dx-refuse",
        scope: "taipei",
        title: "臺北市：家人不願意去醫院時可以試的做法",
        lines: [
          {
            text: "告訴家人是去醫院看其他疾病，例如失眠、肌肉痠痛、頭痛。",
            cite: c(TP_REFUSE, "可嘗試告訴患者去醫院看其他疾病(如：失眠、肌肉痠痛、頭痛)"),
          },
          {
            text: "或邀請家人陪同其他家人就診。",
            cite: c(TP_REFUSE, "或邀請患者陪同家人就診"),
          },
          {
            text: "請志工或專業人員在診間外注意家人動向，由家屬先進診間與醫師溝通，再帶家人進去。",
            cite: c(TP_REFUSE, "先請志工或專業人員於診間外協助注意患者動向，由家屬先進診間與醫師溝通後再帶患者進入診間。"),
          },
          // 官方 115-12-17 刪掉「帶患者常去的地方（市場、公園）順道就醫」那句，網站跟著拿掉
          {
            text: "家人不願意外出就診，可聯繫失智共照中心個管師，共同討論適合的就醫方式。",
            cite: c(TP_REFUSE, "如果患者不願意外出就診，可與本院失智共照中心個管師聯繫，共同討論出適合患者的就醫方式。"),
          },
        ],
      },
      {
        id: "dx-refuse-phones",
        scope: "taipei",
        title: "臺北市立聯合醫院各院區失智共照中心個管師電話",
        lines: [
          {
            text: "選離家最近的院區撥打，與個管師討論適合的就醫方式。",
            cite: c(TP_REFUSE, "可與本院失智共照中心個管師聯繫，共同討論出適合患者的就醫方式。"),
          },
        ],
        phones: REFUSE_PHONES.map((p) => ({ n: p.n, tel: p.tel, cite: { url: TP_REFUSE, q: p.q } })),
      },
    ],
  },
  {
    id: "line",
    title: "打電話詢問",
    items: [
      {
        id: "dx-line",
        scope: "all",
        title: "失智症關懷專線",
        lines: [
          {
            text: "失智症關懷專線，週一至週五 09:00-21:00。",
            cite: c(GOV_TW_DX, "失智症關懷專線", "週一至週五 09:00-21:00"),
          },
        ],
        phones: [{ n: "0800-474-580", tel: "0800474580", cite: { url: GOV_TW_DX, q: "0800-474-580" } }],
      },
    ],
  },
];
