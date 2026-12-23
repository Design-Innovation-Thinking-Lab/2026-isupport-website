// 研究者 2026-11-18 核准的目標頁改版（docs/追溯表_目標頁_2026-11-17.md「7 頁修改建議：現在 → 改完」），
// 寫進 services.ts、results.ts、calc.ts 的句子。這三個檔的文字原本逐字取自凍結原型（verbatim.test.ts 核對），
// 這裡列出的句子改以追溯表為準：每句附官方逐字原文（guides.test.ts 核對原文在快照裡、數字在原文裡），
// 只有追溯表明寫「網站自己的範圍說明」的句子用 own 標出依據、不附原文。
// 句子只寫在這裡一次：services.ts、results.ts、calc.ts 引用這裡的 text，不另外抄一份。
// verbatim.test.ts 依 at 找到資料裡的位置，確認「和原型不同的字串」剛好就是這裡列的，不多不少。
import type { GuideCite, GuideLine } from "./guides";
import type { Cite, CityCode } from "./types";

/** 句子在資料裡的位置：服務的欄位（whatMore、more），或 RESULTS／CALC_TEXT 的路徑。 */
export type RevisionAt =
  | { svc: string; cities: "all" | readonly CityCode[]; field: "whatMore" | "more" }
  | { path: string };

export interface Revision extends GuideLine {
  /** 追溯表「7 頁修改建議」的項次 */
  item: number;
  at: RevisionAt;
  /** 被這句取代的原型舊句（追溯表的「現在」）；新加的句子不寫。和原型比對的測試靠它把舊句換回來 */
  replaces?: string;
}

const WDA_FAQ = "https://fw.wda.gov.tw/wda-employer/home/download-file/2c95efb39895cb87019896c31bd10227.pdf";
const N1966_RESPITE = "https://1966.gov.tw/LTC/cp-6454-70075-207.html";
const TP_DAYCARE = "https://dosw.gov.taipei/cp.aspx?n=3E3C1D86A51BF473";
const LAW_DISABILITY = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0020020";
const LAW_DISABILITY_TABLE = "https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000399716&lan=C";
const TP_BRACELET_FAQ = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=6E578041C426AAE9";
const TP_DISCHARGE = "https://health.gov.taipei/News_Content.aspx?n=26224E50941C912A&s=6209A147738D85D1&sms=88CB8FF290426B1F";
const LAW_LTC = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0070059";
const FSC_LTC_INSURANCE =
  "https://www.fsc.gov.tw/ch/home.jsp?aplistdn=ou%3Dnews%2Cou%3Dmultisite%2Cou%3Dchinese%2Cou%3Dap_root%2Co%3Dfsc%2Cc%3Dtw&dataserno=201901080006&dtable=News&id=96&mcustomize=news_view.jsp&parentpath=0%2C2";

const c = (url: string, ...qs: string[]): GuideCite[] => qs.map((q) => ({ url, q }));
const TWIN: readonly CityCode[] = ["taipei", "newtaipei"];

export const REV = {
  // 第 7 項：找人照顧頁，外籍看護連結上方（臺北與新北相同）
  foreignWait1966: {
    item: 7,
    at: { svc: "foreign_carer", cities: TWIN, field: "more" },
    text: "等外籍看護的期間，可以打 1966，由照顧管理專員到宅評估。",
    cite: c(WDA_FAQ, "可以打1966，經過照顧管理專員到宅評估", "協助雇主渡過照護空窗期"),
  },
  foreignWaitLevel: {
    item: 7,
    at: { svc: "foreign_carer", cities: TWIN, field: "more" },
    text: "評估後符合長照需要等級第 2 至 8 級，可以使用長照照顧服務。",
    cite: c(WDA_FAQ, "如果有符合長照需要等級第2至8級，可以使用長照照顧服務。"),
  },
  // 第 8 項：喘息服務的說明下方（全國相同）
  respiteThree: {
    item: 8,
    at: { svc: "respite", cities: "all", field: "whatMore" },
    text: "喘息服務有三種方式：居家、社區、機構。",
    cite: c(
      N1966_RESPITE,
      "居家喘息：藉由受過訓練之照顧服務員至個案家中",
      "社區喘息：個案白天至日間照顧中心/巷弄長照站或於夜間至小規模多機能服務中心",
      "機構喘息：個案至住宿式長照機構接受短暫照顧",
    ),
  },
  respiteMix: {
    item: 8,
    at: { svc: "respite", cities: "all", field: "whatMore" },
    text: "可以依需要選擇，也可以混合搭配。",
    cite: c(N1966_RESPITE, "喘息服務提供下列三種服務方式，民眾可依需要選擇適合之喘息服務模式或採混合配搭使用。"),
  },
  // 第 10 項：臺北日間照顧的補充清單（取代原本的「資格：長照等級達第 2 級以上。」）
  dayCareQual: {
    item: 10,
    at: { svc: "day_care", cities: ["taipei"], field: "more" },
    replaces: "資格：長照等級達第 2 級以上。",
    text: "資格：長照等級第 2 級以上，由長期照顧管理中心評估核定。",
    cite: c(TP_DAYCARE, "長照需要等級第2級（含）以上，且須經長期照顧管理中心評估核定使用本市老人日間照顧服務機構"),
  },
  dayCareTypes: {
    item: 10,
    at: { svc: "day_care", cities: ["taipei"], field: "more" },
    text: "臺北市的日間照顧機構依主要服務對象，分失能身心障礙者日照與老人日照。",
    cite: c(TP_DAYCARE, "註：本市日間照顧服務機構依主要服務對象區分失能身心障礙者及老人日照，此處僅列冊公告老人日間照顧服務機構。"),
  },
  // 第 16 項：身心障礙證明卡的補充清單（臺北與新北）。附表只寫程度 1、2、3，不寫輕中重
  disabilityCdr: {
    item: 16,
    at: { svc: "disability_cert", cities: TWIN, field: "more" },
    text: "身心障礙鑑定的高階認知功能基準，其中一項是臨床失智評估（CDR）：等於 1 為程度 1，等於 2 為程度 2，大於或等於 3 為程度 3。",
    cite: c(
      LAW_DISABILITY_TABLE,
      "b164高階認知功能",
      "目標導向相關的執行功能有顯著困難，造成一般日常生活及學業、工作等功能方面有明顯持續適應困難或負二個標準差(不含)至負三個標準差(含)或臨床失智評估等於1。",
      "目標導向相關的執行功能有嚴重程度困難，在一般日常生活及學業、工作等多方面之活動有嚴重適應困難或低於負三個標準差或臨床失智評估等於2。",
      "因目標導向相關的執行功能困難，幾乎在所有的領域都無法獨立維持功能或臨床失智評估大於或等於3。",
    ),
  },
  disabilityAssess: {
    item: 16,
    at: { svc: "disability_cert", cities: TWIN, field: "more" },
    text: "申請人帶鑑定表到鑑定機構辦理鑑定，內容包括診察、診斷或檢查。",
    cite: c(LAW_DISABILITY, "申請人應持鑑定表，至鑑定機構辦理鑑定，其鑑定內容包括診察、診斷或檢查。"),
  },
  disabilityRecords: {
    item: 16,
    at: { svc: "disability_cert", cities: TWIN, field: "more" },
    text: "申請人有最近三個月內的就診紀錄或診斷證明，足以判定障礙程度時，鑑定機構可以免重複診察、診斷或檢查。",
    cite: c(
      LAW_DISABILITY,
      "申請人具有最近三個月內之就診紀錄或診斷證明，足以供鑑定機構判定其身體系統構造或功能之障礙程度時，該鑑定機構得免重複前項之診察、診斷或檢查。",
    ),
  },
  // 第 21 項：臺北愛的手鍊卡的說明後面
  braceletNoGps: {
    item: 21,
    at: { svc: "bracelet", cities: ["taipei"], field: "whatMore" },
    // 2026-11-21 反向數字檢查：原改寫句漏了「24小時」，整句換成原文
    text: "走失手鍊僅有防銹金屬材質，記載個案編號及24小時服務專線，並無GPS定位功能。",
    cite: c(TP_BRACELET_FAQ, "走失手鍊僅有防銹金屬材質，記載個案編號及24小時服務專線，並無GPS定位功能。"),
  },
  // 第 11 項：住院頁主要按鈕和標題用同一個詞（研究者 11/09 同意）
  hospitalCta: {
    item: 11,
    at: { path: "RESULTS.6.cta.label" },
    replaces: "向病房護理站詢問",
    text: "向出院準備小組詢問",
    cite: c(N1966_RESPITE, "或於住院期間洽詢醫院出院準備服務小組。"),
  },
  // 第 13 項：說明句拿掉「PAC」
  hospitalLead: {
    item: 13,
    at: { path: "RESULTS.6.lead" },
    replaces: "醫院可在出院前協助完成評估，也會判斷是否屬 PAC 收案對象；長照等級與服務仍由照管中心核定。",
    text: "醫院可在出院前協助完成評估，也會判斷家人是否符合收案條件；長照等級與服務仍由照管中心核定。",
    cite: [
      ...c(TP_DISCHARGE, "由醫院評估人員協助在院完成長照失能評估"),
      ...c(LAW_LTC, "四、評估期間符合衛生福利部中央健康保險署公告之急性後期整合照護計畫之收案對象。"),
    ],
  },
  // 第 12 項：「接下來會發生什麼」第 1 步寫出簡易照顧計畫是回家第一週的事
  hospitalAfter1: {
    item: 12,
    at: { path: "RESULTS.6.after[0]" },
    replaces: "醫院的出院準備小組在出院前協助完成評估與簡易照顧計畫",
    text: "醫院的出院準備小組在出院前協助完成評估，並針對回家第一週的需求，擬定簡易照顧計畫",
    cite: c(TP_DISCHARGE, "由醫院評估人員協助在院完成長照失能評估，並針對出院返家首週最急迫的需求擬定「簡易照顧計畫」"),
  },
  // 第 17 項：試算的「不含」清單（網站自己的範圍說明）與長照保險的說明
  calcExcludes: {
    item: 17,
    at: { path: "CALC_TEXT.excludes" },
    replaces: "　特別照顧津貼、身心障礙證明相關補助、輔具補助、交通接送。交通接送和輔具的比例不同，寫在各項裡。",
    text: "　特別照顧津貼、身心障礙證明相關補助、輔具補助、交通接送、長期照顧保險。",
    cite: [],
    own: "追溯表第 17 項：試算範圍是網站自己的說明，沒有官方原文",
  },
  calcInsurance: {
    item: 17,
    at: { path: "CALC_TEXT.insurance" },
    text: "長期照顧保險是另外購買的保險商品。",
    cite: c(FSC_LTC_INSURANCE, "金管會提醒民眾可考量自身需求，適時購買長期照顧保險商品，為長期照顧風險預做準備。"),
  },
} satisfies Record<string, Revision>;

export const REVISIONS: readonly Revision[] = Object.values(REV);

// ===== 官方出處監測 2026-12-04 修正（研究者 12-04 回「照建議」）=====
// 監測基準日找到的原文落差裡，有兩項服務「內容還對，官方只是換了出處頁或改了寫法」：
//   臺北「住宿式機構入住與補助」：電話與洽辦單位搬到社會局補助頁的「洽辦資訊」分頁，引文網址換成分頁網址。
//   新北「預防走失：衛星定位」：輔具資源中心改版，電話預約、線上申請與遠距評估的原文換了寫法。
// services.ts 的逐欄出處（CITES）與欄位文字照凍結原型逐字複製，這兩處改動不改原型，登記在這裡：
// was 是原型那一段（逐字），now 是現在官方頁上的逐字原文；services.ts 建 CITES 時照這張表替換，
// services.test.ts、verbatim.test.ts 用同一張表把 CITES 還原成原型再比、並放行這幾個位置。
// 官方頁文字轉成快照時，電話連結會在號碼後面接 [tel:…]，一段引文不能跨過去，所以官方的一句電話原文拆成三段。

export interface ServiceSourceFix {
  svc: string;
  city: CityCode;
  /** 畫面欄位的文字改動：was 是原型的字串，now 是現在的字串（改的是官方的新稱呼） */
  field?: { name: "step1"; was: string; now: string };
  /** 電話按鈕上顯示的文字（phones[index].n）改動：was 是原型的字串，now 是現在的字串（官方換了分機） */
  phone?: { index: number; was: string; now: string };
  /** 逐欄出處（CITES）的改動：was 是原型那一段，now 取代它（可拆成幾段，位置不變） */
  cites: Array<{ was: Cite; now: Cite[] }>;
}

const TP_DOSW_RES = "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44";
const TP_DOSW_RES_CONTACT = "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44&s=A1C88B7C5D2C8916";
const NT_ATRC = "https://atrc.aihsin.ntpc.gov.tw/Service/2";
const GPS_STEP1_WAS = "電話或 App 預約新北市輔具資源中心評估；遠距評估可用 LINE，需事先預約。";
/** 新北衛星定位器第一步的畫面文字：官方現在叫「Easy Go 線上申請」，只改這個稱呼，services.ts 引用這裡 */
export const NT_GPS_STEP1 = "電話或 Easy Go 線上申請預約新北市輔具資源中心評估；遠距評估可用 LINE，需事先預約。";
const NT_CERT = "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110022";
const NT_CERT_PHONE_WAS = "(02)2960-3456 分機 3620、3792、3644";
/**
 * 新北身心障礙證明的電話按鈕文字（官方出處監測 2026-12-19 兩週統計：第三個分機 3644 改成 3794）。
 * 撥號用的第一個分機 3620 沒變，tel 不動；services.ts 引用這裡。
 */
export const NT_CERT_PHONE = "(02)2960-3456 分機 3620、3792、3794";

export const SOURCE_FIXES: readonly ServiceSourceFix[] = [
  {
    svc: "residential",
    city: "taipei",
    cites: [
      {
        was: { fields: ["phones", "who", "later"], url: TP_DOSW_RES, quote: "聯絡電話 1999(外縣市02-27208889)轉1571" },
        now: [{ fields: ["phones", "who", "later"], url: TP_DOSW_RES_CONTACT, quote: "聯絡電話 1999(外縣市02-27208889)轉1571" }],
      },
      {
        was: { fields: ["who", "later"], url: TP_DOSW_RES, quote: "入住老人福利機構者請洽老人福利科入住護理之家請洽衛生局長期照護科" },
        now: [{ fields: ["who", "later"], url: TP_DOSW_RES_CONTACT, quote: "入住老人福利機構者請洽老人福利科入住護理之家請洽衛生局長期照護科" }],
      },
    ],
  },
  {
    svc: "gps",
    city: "newtaipei",
    field: { name: "step1", was: GPS_STEP1_WAS, now: NT_GPS_STEP1 },
    cites: [
      {
        was: {
          fields: ["what"],
          url: NT_ATRC,
          quote: "適合遠距評估之輔具項目:■帶輪型助步車■移位類輔具■行動電話機-具雙向即時影像傳輸功能型■個人衛星定位器",
        },
        now: [
          {
            fields: ["what"],
            url: NT_ATRC,
            quote: "適合遠距評估的輔具：帶輪型助步車移位類輔具行動電話機（具雙向即時影像傳輸功能型）個人衛星定位器",
          },
        ],
      },
      {
        was: {
          fields: ["first", "step1", "phones", "who"],
          url: NT_ATRC,
          quote: "請來電預約 蘆洲中心(02)8286-7045#9(總機) 、新店中心(02)2912-1911#9(總機)或是透過APP線上申請",
        },
        now: [
          { fields: ["first", "step1", "phones", "who"], url: NT_ATRC, quote: "打電話：蘆洲中心 (02) 8286-7045" },
          { fields: ["phones", "who"], url: NT_ATRC, quote: "#9（總機）、新店中心 (02) 2912-1911" },
          { fields: ["phones", "step1"], url: NT_ATRC, quote: "#9（總機）；或用 Easy Go 線上申請" },
        ],
      },
      {
        was: { fields: ["step1"], url: NT_ATRC, quote: "遠距評估需先提前預約時間，主要使用通訊軟體LINE，以通話、視訊方式進行遠距評估" },
        now: [{ fields: ["step1"], url: NT_ATRC, quote: "先預約時間，主要用 LINE 通話或視訊進行。" }],
      },
    ],
  },
  // 2026-12-22：新北身心障礙證明的第三個分機官方改成 3794（監測 12/07 起每天找不到舊原文）
  {
    svc: "disability_cert",
    city: "newtaipei",
    phone: { index: 0, was: NT_CERT_PHONE_WAS, now: NT_CERT_PHONE },
    cites: [
      {
        was: { fields: ["phones"], url: NT_CERT, quote: "聯絡電話:(02)2960-3456 分機3620、3792、3644；(02)29597121分機19、22" },
        now: [{ fields: ["phones"], url: NT_CERT, quote: "聯絡電話:(02)2960-3456 分機3620、3792、3794；(02)29597121分機19、22" }],
      },
    ],
  },
];

/** 逐欄出處某一段是不是同一段（欄位、網址、引文都相同）。 */
export const sameCite = (a: Cite, b: Cite): boolean => a.url === b.url && a.quote === b.quote && a.fields.join(" ") === b.fields.join(" ");

/** 某項服務在某縣市的某個欄位，追溯表改版加的句子用到的官方網址（出處連結要一起列出）。field 不給時列全部欄位。 */
export function revisionUrls(serviceId: string, city: CityCode | "other", field?: "whatMore" | "more"): string[] {
  const urls = REVISIONS.filter((r) => {
    if (!("svc" in r.at) || r.at.svc !== serviceId || (field && r.at.field !== field)) return false;
    return r.at.cities === "all" || (city !== "other" && r.at.cities.includes(city));
  }).flatMap((r) => r.cite.map((x) => x.url));
  return [...new Set(urls)];
}
