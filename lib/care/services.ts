// 照護資源入口：16 項服務、各縣市申請資料、逐欄出處。
// 文字、數字、電話、網址逐字複製自 docs/prototypes/care-entry-v2/index.html（2026-11-09，凍結原型）。
// 改這個檔案的內容以前，先改原型的來源並重新查證；lib/care/verbatim.test.ts 的逐字比對測試會擋下和原型不同的文字。
// 例外：研究者 2026-11-18 核准的追溯表改版句子，文字與官方原文寫在 lib/care/revisions.ts（REV），這裡只引用。
// 例外：2026-12-04 官方出處監測的修正（新北衛星定位器第一步的稱呼、兩項服務的逐欄出處）寫在 revisions.ts（NT_GPS_STEP1、SOURCE_FIXES），CITES 建好後照那張表替換。
// 例外：2026-12-22 新北身心障礙證明第三個分機 3644→3794，按鈕文字（NT_CERT_PHONE）與引文也登記在 SOURCE_FIXES。
import { NT_CERT_PHONE, NT_GPS_STEP1, REV, SOURCE_FIXES, sameCite } from "./revisions";
import type { CityCode, CityInfo, CityService, Cite, FirstChannel, Phone, Service, SourceRef } from "./types";

/* ===== 申請與進度查詢網址 ===== */
export const LTC_APPLY = "https://ltc.health.gov.taipei/tplcPublic/front/applyNormal";
export const LTC_PROGRESS = "https://ltc.health.gov.taipei/tplcPublic/front/applyInquire";
export const NTPC_APPLY = "https://service.ntpc.gov.tw/eservice/Ac124014.action";
export const NTPC_PROGRESS = "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=124014";

/* ===== 電話、照顧需求分類、縣市 ===== */
export const P1966: Phone = { n: "1966", tel: "1966", note: "週一至週五 08:30-12:00、13:30-17:30" };
export const NP1966: Phone = { n: "1966", tel: "1966" };
export const TOPICS = ["白天有人照顧", "讓自己喘口氣", "出門就醫", "輔具與居家改善", "經濟補助", "預防走失", "其他"] as const;

/* 縣市：CITY 放各市的長照申請資料：
   ltcApply 線上申請網址、ltcProgress 查進度網址（兩市都是線上申請在前，1966 與親洽在後）、
   walkIn 親洽的地方、ltcPrep 申請要準備的文件、ltcWho 誰會聯絡你、haveWho 已有長照等級時誰會聯絡你、ltcTime 官方有寫的時間 */
export const CITY_ORDER: readonly CityCode[] = ["taipei", "newtaipei"];
export const CITY: Record<CityCode, CityInfo> = {
  taipei: { name: "臺北市", gov: "臺北市政府", ltcApply: LTC_APPLY, ltcProgress: LTC_PROGRESS, walkIn: "", ltcPrep: [],
    ltcWho: "照管專員一般在 24 小時內來電，再到府評估；之後個管師和你討論照顧計畫，再連結服務單位。", haveWho: "個管師和你討論照顧計畫，再連結服務單位。", ltcTime: "", phones1966: P1966 },
  newtaipei: { name: "新北市", gov: "新北市政府", ltcApply: NTPC_APPLY, ltcProgress: NTPC_PROGRESS,
    walkIn: "區公所、衛生所、長照分站，或醫院出院準備服務單位",
    ltcPrep: ["失智家人：一年內由神經科或精神科專科醫師開立、載明 CDR 分數的診斷證明", "評估時提供主要照顧者與次要照顧者資料"],
    ltcWho: "照管專員到府評估；之後個管師、特約單位與你聯絡。", haveWho: "個管師、特約單位與你聯絡。", ltcTime: "雲端櫃檯寫處理期限 10 天。", phones1966: NP1966 },
};

/* 雙北各行政區在 units.ts 的 DISTRICTS；這裡不重複 */

/* ===== 16 項服務 ===== */
/* 每項服務：外層放全國相同的欄位（名稱、分類、要不要長照等級、一句說明），city 底下放各市不同的欄位。
   city 內的欄位：
   first 第一步的管道（online 線上、phone 電話、onsite 現場；原文沒寫就不放）、mail 可郵寄、step1 怎麼申請、url 申請網址、
   phones 電話、where 去哪裡、prep 要準備的文件、who 誰會聯絡你、later 申請之後、more 其他說明、src 資料來源網址。
   手鍊另有 fee 費用、sites 現場可領的地點、form 申請書下載網址。
   cite 逐欄出處放在下面的 CITES 區塊（檢查 check_sources_1108.mjs 逐段核對官方頁面快照）。
   ltc：需要長照等級才能用（true）、不需要（false）、原文沒寫（null） */
const SVCS: Service[] = [
  { id: "home_care", name: "居家服務", sub: "有人到家幫忙", topic: "白天有人照顧", ltc: true,
    what: "照顧服務員到家，協助洗澡、備餐、陪同就醫等日常照顧。",
    city: {
      taipei: { first: "online", step1: "到臺北市長照線上申請，服務種類勾選「居家服務」。",
        url: LTC_APPLY, phones: [P1966],
        who: "照管專員到家評估，之後由個管師和你討論照顧計畫。",
        later: ["照管專員到家評估", "個管師和家屬討論照顧計畫，再連結服務單位"],
        more: ["資格：長照等級達第 2 級以上。", "限制：家裡聘外籍看護、家庭幫傭或中階技術家庭看護時，不能使用居家服務。"],
        src: "https://1966.gov.tw/LTC/cp-6451-69935-207.html" },
      newtaipei: {} } },
  { id: "day_care", name: "日間照顧", sub: "白天到日照中心", topic: "白天有人照顧", ltc: true,
    what: "家人白天到日照中心，接受照顧、用餐、參加活動。",
    city: {
      taipei: { first: "online", step1: "到臺北市長照線上申請，服務種類勾選「日間照顧服務」。",
        url: LTC_APPLY, phones: [P1966],
        who: "照管專員到家評估，之後由個管師和你討論照顧計畫。",
        later: ["照管專員到家評估", "個管師和家屬討論照顧計畫，再連結日間照顧中心"],
        more: [REV.dayCareQual.text, REV.dayCareTypes.text, "從住家到日照中心的接送可以另外安排，住家到中心十公里以內的接送費用由長照給付，超過十公里的部分自付。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=3E3C1D86A51BF473" },
      newtaipei: {} } },
  { id: "family_care", name: "家庭托顧", sub: "白天到托顧家庭", topic: "白天有人照顧", ltc: true,
    what: "家人白天到照顧服務員家中接受照顧。",
    city: {
      taipei: { first: "phone", extra: true, step1: "先打電話給臺北市社會局的受託單位，安排參訪托顧家庭。",
        phones: [{ n: "02-2893-0563", tel: "0228930563", note: "社團法人中華民國士林靈糧堂社會福利協會" }],
        who: "受託單位；之後申請長照，由照管專員評估。",
        later: ["需要這項服務時，再向臺北市長期照顧管理中心申請評估，服務種類勾選「家庭托顧服務」"],
        more: ["資格：長照等級達第 2 級以上。", "接送可以另外安排，住家到托顧家庭十公里以內的接送費用由長照給付，超過十公里的部分自付。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=C7C58613FCCDA57E" },
      newtaipei: {} } },
  { id: "respite", name: "喘息服務", topic: "讓自己喘口氣", ltc: true,
    what: "照顧者需要休息時，可選照顧服務員到家、白天到日照，或短期住進機構。",
    whatMore: [REV.respiteThree.text, REV.respiteMix.text],
    city: {
      taipei: { first: "online", step1: "到臺北市長照線上申請，服務種類勾選「喘息服務」；也可以打 1966。",
        url: LTC_APPLY, phones: [P1966],
        who: "照管專員、個管師（社區整合型服務中心）、特約單位。",
        later: ["照管專員到家評估", "個管師和家屬討論，擬定照顧計畫", "需要喘息時向個管師提出，由個管師連結服務單位"],
        more: ["資格：長照需要等級 2 至 8 級。", "額度：失能第二級至第六級每年最高 32,340 元；第七、八級每年最高 48,510 元。", "聘有外籍看護的家庭，外看休假或因故請假時可以申請。"],
        src: "https://1966.gov.tw/LTC/cp-6454-70075-207.html" },
      newtaipei: {} } },
  { id: "aids_ltc", name: "長照輔具與居家無障礙改善", topic: "輔具與居家改善", ltc: true,
    what: "家人需要輔具，或居家環境要裝扶手、移除門檻等改善工程。",
    city: {
      taipei: { first: "online", step1: "先取得長照等級：到臺北市長照線上申請，服務種類勾選「輔具及居家無障礙改善服務」，或打 1966。",
        url: LTC_APPLY, phones: [P1966],
        who: "輔具中心專業評估人員、特約門市。",
        later: ["輔具中心專業人員評估，開立評估報告書與結果通知書", "依報告書到特約門市購買或租賃，只付自負額", "居家無障礙改善要附住宅證明"],
        more: ["額度：每人每 3 年 40,000 元。", "資格：居住臺北市，長照需要等級 2 級以上，還要符合其一：65 歲以上、領有身心障礙證明、55 歲以上原住民、失智症者、符合急性後期整合照護計畫收案條件。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=743FC7866A1A3F3C" },
      newtaipei: {} } },
  { id: "aids_disability", name: "身心障礙者輔具費用補助", topic: "輔具與居家改善", ltc: false,
    what: "領有身心障礙證明者，買輔具之前先申請審核，才能請領補助。",
    city: {
      taipei: { first: "onsite", step1: "買輔具之前，先到醫院由醫師診斷、治療師評估，再向社會局申請審核；先買再申請拿不到補助。",
        where: "醫院（診斷與評估），輔具中心可開立輔具評估報告書，再向社會局提出申請",
        prep: ["申請書", "國民身分證", "3 個月內身心障礙鑑定醫院醫師診斷證明書正本", "3 個月內輔具評估報告書正本（依申請項目附）"],
        phones: [{ n: "1999", tel: "1999", note: "社會局身心障礙者福利科分機 1358、1617、6964" }],
        who: "社會局、輔具中心。",
        later: ["社會局審核通過後，依通過的內容購買", "審核通過公文日期起 6 個月內購買，購買後送憑證向社會局核銷請款"],
        more: ["資格：設籍臺北市，最近 1 年在國內居住達 183 日，領有臺北市核發或註記的身心障礙證明。", "約 242 項輔具，每人每 2 年最多 4 項。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=49304F9B0793FFEF" },
      newtaipei: {} } },
  { id: "transport", name: "長照交通接送", sub: "就醫", topic: "出門就醫", ltc: true,
    what: "家人從家到醫院看診、復健或透析的往返接送。",
    city: {
      taipei: { first: "online", step1: "到臺北市長照線上申請，服務種類勾選「交通接送服務」；也可以打 1966。",
        url: LTC_APPLY, phones: [P1966],
        who: "照管中心、交通接送單位。",
        later: ["照管中心評估並確認長照等級", "等級通過後，用預約平台 https://tpeltct.dosw.gov.taipei/ 或 LINE 官方帳號 @taipeicareride 訂車，使用前一日預約", "起迄點其中一端是家，另一端是醫院或診所，車輛接送"],
        more: ["資格：居住臺北市，長照需要等級 2 級以上，限用於居家與醫療院所間往返就醫、定期復健或透析治療。", "每月給付最高 1,680 元；補助：一般戶（第三類）70%、第二類 90%、第一類（低收入戶、中低收入戶）100%。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=1847C5A001C1DC3C" },
      newtaipei: {} } },
  { id: "foreign_carer", name: "聘僱外籍看護", topic: "白天有人照顧", ltc: false,
    what: "先證明家人符合資格並向衛生局送件，再向勞動部申請招募許可。",
    city: {
      taipei: { first: "onsite", mail: true, step1: "家人先到評估醫院取得「病症暨失能診斷證明書」，或備齊免評文件，再向衛生局郵寄或臨櫃送件。",
        where: "市政大樓 1 樓北區聯合服務中心；或郵寄到臺北市信義區市府路 1 號西南區 2 樓（臺北市政府衛生局外籍看護申審業務收）",
        prep: ["病症暨失能診斷證明書，或免評文件"],
        phones: [{ n: "1999 轉 1865 至 1868", tel: "1999", note: "外縣市 02-2720-8889；週一至週五 上午 8 時 30 分至 12 時、下午 1 時 30 分至 5 點 30 分" }],
        who: "醫院、衛生局外籍看護申審窗口。",
        later: ["向勞動部申請招募許可，家庭看護工雇主可以經由網路線上申辦系統辦理"],
        more: ["聘有外籍看護的家庭，被照顧者經評估為長照需要等級 2 級以上時，可申請專業服務、喘息、交通接送、輔具、居家無障礙改善、到宅沐浴車。", REV.foreignWait1966.text, REV.foreignWaitLevel.text],
        src: "https://health.gov.taipei/News_Content.aspx?n=543E5C5FAF8B5828&sms=E13B8A974C8B2833&s=C57836778F22C392" },
      newtaipei: {} } },
  { id: "disability_cert", name: "身心障礙證明與補助", topic: "經濟補助", ltc: false,
    what: "申請身心障礙證明；取得後可再申請生活與照顧費用補助。",
    city: {
      taipei: { first: "onsite", mail: true, step1: "設籍臺北市者，到任一區公所社會課填申請表；不便出門可郵寄，洽戶籍所在地區公所社會課；也可以線上用社家署身心障礙服務入口網申請。",
        alsoUrl: "https://dpws.sfaa.gov.tw/online_apply.jsp",
        where: "任一區公所社會課；郵寄洽戶籍所在地區公所社會課",
        prep: ["申請書", "身分證正背面影本", "印章（未攜帶可簽名）", "3 個月內 1 吋半身照 3 張"],
        phones: [{ n: "1999", tel: "1999", note: "外縣市 02-2720-8889" }],
        who: "區公所、鑑定醫院。",
        later: ["到臺北市指定鑑定醫療機構鑑定", "區公所發文通知結果，符合者核發證明"],
        more: ["初次鑑定要帶：申請書、身分證正背面影本、印章（未攜帶可簽名）、3 個月內 1 吋半身照 3 張。", REV.disabilityCdr.text, REV.disabilityAssess.text, REV.disabilityRecords.text],
        src: "https://dosw.gov.taipei/cp.aspx?n=26BB4C5F2992FAFB" },
      newtaipei: {} } },
  { id: "residential", name: "住宿式機構入住與補助", topic: "其他", ltc: null,
    what: "查詢住宿式機構與空床；入住後可申請補助。",
    city: {
      taipei: { first: "online", step1: "先到臺北市機構空位查詢網站找機構，再聯絡機構；網站每月更新一次，詳細可用床位請洽該機構。",
        url: "https://orgvacinqusys.gov.taipei/", phones: [{ n: "1999 轉 1571", tel: "1999,1571", note: "社會局承辦窗口；外縣市 02-2720-8889" }],
        who: "機構、社會局老人福利科、衛生局長照科。",
        later: ["向機構洽詢並簽約", "補助要入住後申請：老人福利機構住民洽社會局老人福利科，護理之家住民洽衛生局長期照護科"],
        more: ["住宿式服務機構使用者補助由衛福部辦理，各縣市服務窗口見：https://1966.gov.tw/LTC/cp-6457-69925-207.html"],
        src: "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44" },
      newtaipei: {} } },
  { id: "dementia_dx", name: "失智症確診、共照中心與據點", topic: "其他", ltc: false,
    what: "疑似或剛確診失智症時，找共同照護中心和據點取得諮詢與課程。",
    city: {
      taipei: { first: "phone", step1: "打 1999 轉 1875（臺北市失智症服務網單一窗口），或直接到醫院、健康服務中心。",
        phones: [{ n: "1999 轉 1875", tel: "1999,1875", note: "外縣市 02-2720-8889 轉 1875" }],
        who: "失智共同照護中心、健康服務中心。",
        later: ["共照中心協助未確診的疑似個案完成就醫診斷", "共照中心追蹤長照或醫療相關服務使用情形，視需要轉介適合的資源"],
        more: ["失智據點提供極輕度至輕度失智者認知促進、緩和失智課程、安全看視與社會參與，也提供照顧者支持團體與照顧訓練課程。", "失能者的長照服務由臺北市長期照顧管理中心受理，電話 1966。"],
        src: "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE" },
      newtaipei: {} } },
  { id: "special_allowance", name: "中低收入老人特別照顧津貼", topic: "經濟補助", ltc: false,
    what: "每月 5,000 元；核准後，居家服務機構每月至少到家督導一次。",
    city: {
      taipei: { first: "online", step1: "到臺北市線上申請區（台北服務通，案件 AI032）申請。",
        url: "https://service.taipei", phones: [{ n: "1999 轉 6966 至 6968", tel: "1999", note: "社會局老人福利科" }],
        prep: ["照顧者與受照顧者身分證正反面影本", "ADL 評估證明", "照顧者郵局存摺封面影本"],
        who: "社會局老人福利科、居家服務機構。",
        later: ["社會局或委託單位用日常生活活動功能（ADL）量表評估，要到重度以上", "核准後，居家服務機構每月到家督導"],
        more: ["受照顧者條件：領有中低收入老人生活津貼、未僱用看護（傭）、由家人實際照顧、住戶籍地。", "照顧者條件：16 歲以上未滿 65 歲、未從事全時工作、同戶籍同住臺北市。", "要準備：照顧者與受照顧者身分證正反面影本、ADL 評估證明、照顧者郵局存摺封面影本。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=71A6E290CB53671F" },
      newtaipei: {} } },
  { id: "bracelet", name: "預防走失：愛的手鍊", topic: "預防走失", ltc: false,
    what: "給有走失之虞的家人申請；24 小時免付費協尋電話 0800-056789。",
    city: {
      taipei: { first: "onsite", mail: true,
        what: "給設籍並實際居住臺北市、有走失之虞的家人申請。手鍊上有個案編號，走失時撥 24 小時免付費電話 0800-056789，就能查到家屬聯絡方式。",
        whatMore: [REV.braceletNoGps.text],
        step1: "備妥應備文件後，郵寄或親洽中華民國老人福利推動聯盟；也可以請失智共同照護中心、各區老人服務中心、社會福利服務中心、社會局身心障礙者福利科或老人福利科代為收件。",
        where: "臺北市大同區長安西路 205 號 2 樓（中華民國老人福利推動聯盟）",
        sites: ["大安社福中心 02-2700-0960", "士林社福中心 02-2835-0247", "信義社福中心 02-2761-6515", "萬華老服中心 02-2361-0666", "中山老服中心 02-2542-0006", "北投老服中心 02-2893-0572"],
        prep: ["身心障礙證明（手冊）、醫師診斷證明書或失蹤查尋人口登記聯單", "申請書", "使用人身分證正反面影本", "三位聯絡人的電話與通訊地址"],
        form: "https://www-ws.gov.taipei/001/Upload/358/relfile/17944/8050314/3fdf54b0-42c9-4e43-b07a-0d52a8c4e066.odt",
        fee: "符合資格者由政府全額補助手鍊製作工本費 250 元與每年 500 元檔案管理費；不符合資格者可自費申請。",
        phones: [{ n: "02-2597-1700", tel: "0225971700", note: "中華民國老人福利推動聯盟" }, { n: "0800-056789", tel: "0800056789", note: "24 小時免付費協尋電話" }],
        who: "中華民國老人福利推動聯盟。",
        later: ["製作後以掛號寄回（附回郵信封，需貼足 36 元郵票），或電話通知後親自領取"],
        more: ["申請對象：設籍並實際居住臺北市，有走失之虞者。走失之虞是指領有智能障礙、精神障礙、自閉症、失智症的身心障礙證明（手冊）、醫師診斷證明書，或曾失蹤並有查尋人口登記聯單。", "手鍊遺失或毀損需要重新製作，酌收工本費 250 元。"],
        src: "https://dosw.gov.taipei/cp.aspx?n=25900D7F6D4932E5&s=067625AC00AA3553" },
      newtaipei: {} } },
  { id: "fingerprint", name: "預防走失：指紋捺印", topic: "預防走失", ltc: false,
    what: "易走失的家人到警察局捺印指紋。",
    city: {
      taipei: { first: "onsite", step1: "逕向警察局各分局鑑識小隊或警察局刑事鑑識中心申請。",
        where: "警察局刑事鑑識中心或各分局鑑識小隊",
        prep: ["身分證、身心障礙證明、健保卡等可證明身分的文件"],
        who: "警察局鑑識小隊、刑事鑑識中心。",
        later: ["到現場捺印"],
        more: ["申請人：本人、家屬或監護人。", "10 人以上可以團體捺印，逕向警察機關申請。"],
        src: "https://dementia.gov.taipei/cp.aspx?n=ECEFBC4ECEEC583F" },
      newtaipei: {} } },
  { id: "gps", name: "預防走失：衛星定位", topic: "預防走失", ltc: false,
    what: "補助自購 GPS 個人衛星定位器；要先評估或審核通過，再自行購買。",
    city: {
      taipei: { first: "onsite", step1: "先洽輔具評估中心評估，或向社會局身心障礙者福利科申請審核。",
        where: "輔具評估中心；或社會局身心障礙者福利科",
        prep: ["評估書、身分證、戶口名簿（輔具補助路線）"],
        who: "輔具中心、社會局身心障礙者福利科。",
        later: ["取得審核通過的公文後，6 個月內自行購買", "帶保固書、發票、廠商功能符合證明送輔具中心撥款"],
        more: ["輔具補助路線要帶評估書、身分證、戶口名簿送輔具中心。", "社會局自辦補助的對象：設籍並實際居住臺北市、經地區型以上醫院診斷失智症者。"],
        src: "https://dementia.gov.taipei/cp.aspx?n=326D6EFD8D6DDF84" },
      newtaipei: {} } },
  { id: "home_medical", name: "到宅醫療", sub: "居家失能個案家庭醫師照護方案", topic: "其他", ltc: null,
    what: "醫師與護理師（個案管理師）做健康與慢性病管理。",
    city: {
      taipei: { who: "醫師與護理師（個案管理師）。",
        more: ["由醫師開立「長期照護醫師意見書」。"],
        src: "https://1966.gov.tw/LTC/cp-6458-70202-207.html" },
      newtaipei: {} } }
];

/* 新北市欄位（docs/新北市服務_線上線下_2026-11-07.md）。官方頁面沒寫的欄位不放，畫面就不顯示。
   what：該市的一句說明和全國不同時才寫（衛星定位）。extra：長照申請那一步之外，這項服務自己還有要做的事。
   以下合併進 SERVICES 每項服務的 city.newtaipei。 */
export const NTPC_FIRST = "可以線上申請，也可以打 1966，或親洽區公所、衛生所、長照分站、醫院出院準備服務單位。";
export const NTPC_UNIT = "https://www.careyou.ntpc.gov.tw/w/agecare/unit";
/* 雙北長照申請表「服務種類」的選項原文（臺北 11/04 快照、新北 11/07 網頁原始碼，見 docs/雙北長照線上申請表_分析_2026-11-07.md）。
   行動計畫的「申請表勾選」用這張表，同一格只列一次（新北的居家、日照、家托是同一格）。 */
export const FORM_BOX: Record<CityCode, Record<string, readonly string[]>> = {
  taipei: { home_care: ["居家服務"], day_care: ["日間照顧服務"], family_care: ["家庭托顧服務"], respite: ["喘息服務"],
    transport: ["交通接送服務"], aids_ltc: ["輔具及居家無障礙改善服務"] },
  newtaipei: { home_care: ["照顧服務(居家服務/日間照顧/家庭托顧)"], day_care: ["照顧服務(居家服務/日間照顧/家庭托顧)"], family_care: ["照顧服務(居家服務/日間照顧/家庭托顧)"],
    respite: ["喘息服務"], transport: ["交通接送"], aids_ltc: ["輔具服務", "居家無障礙環境改善"] },
};

/** 申請長照時，每項服務在申請表要勾的格子；同一格只列一次（新北的居家、日照、家托是同一格）。 */
export function formBoxes(ids: readonly string[], city: CityCode): string[] {
  return [...new Set(ids.flatMap((id) => (FORM_BOX[city] || {})[id] || []))];
}

/* 每項服務除了主要管道（first），說明裡也寫到的其他管道；徽章與「申請方式」篩選都用這張表。
   只收「同一步可以改用」的管道：先打電話再到現場這類先後步驟不算（例如臺北指紋捺印）。 */
export const CHAN_ALSO: Record<CityCode, Record<string, readonly FirstChannel[]>> = {
  taipei: { home_care: ["phone"], day_care: ["phone"], respite: ["phone"], aids_ltc: ["phone"], transport: ["phone"],
    disability_cert: ["online"], dementia_dx: ["onsite"] },
  newtaipei: { home_care: ["phone", "onsite"], day_care: ["phone", "onsite"], family_care: ["phone", "onsite"], respite: ["phone", "onsite"],
    transport: ["phone", "onsite"], aids_disability: ["phone", "onsite"], bracelet: ["onsite"], dementia_dx: ["onsite"], disability_cert: ["onsite"],
    fingerprint: ["onsite"], gps: ["online"] },
};

/** 該服務在這個縣市可以走的管道：主要管道在前，說明裡也寫到的其他管道在後；沒有主要管道就回傳空陣列。 */
export function channelsOf(s: Service, city: CityCode): FirstChannel[] {
  const c = s.city[city];
  return c.first ? [c.first, ...((CHAN_ALSO[city] || {})[s.id] || [])] : [];
}

const NEWTAIPEI: Record<string, CityService> = {
  home_care: { first: "online", step1: "提出新北市長照申請，服務種類選「照顧服務(居家服務/日間照顧/家庭托顧)」。" + NTPC_FIRST, url: NTPC_APPLY, phones: [NP1966],
    who: "照管專員、個管師、特約單位。",
    later: ["照管專員到家評估", "照顧服務員到家"],
    more: ["資格：65 歲以上（原住民 55 歲以上）、領有身心障礙證明、失智症，或急性後期整合照護計畫收案對象，需經照管中心評估。", "限制：名下聘有外籍看護、家庭幫傭時不能使用居家服務，也不能進醫療院所或機構使用。", "自付比例分三類：0%、5%、16%。"],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/service-ba" },
  day_care: { first: "online", step1: "提出新北市長照申請，服務種類選「照顧服務(居家服務/日間照顧/家庭托顧)」。" + NTPC_FIRST, url: NTPC_APPLY, phones: [NP1966],
    who: "照管專員、個管師、特約單位。",
    later: ["照管專員到家評估", "到日照中心，可安排住家與日照中心往返接送"],
    more: ["資格同居家服務；全日住宿式服務及團體家屋使用者不適用。", "聘有外籍看護的家庭可以使用，給付額度為照顧及專業服務額度的 30%。", "自付比例分三類：0%、5%、16%。"],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/service-bb" },
  family_care: { first: "online", step1: "提出新北市長照申請，服務種類選「照顧服務(居家服務/日間照顧/家庭托顧)」。" + NTPC_FIRST, url: NTPC_APPLY, phones: [NP1966],
    who: "照管專員、個管師、特約單位。",
    later: ["照管專員到家評估", "到托顧家庭"],
    more: ["對象與費用同日間照顧；聘有外籍看護的家庭給付額度為 30%。", "托顧單位名冊：" + NTPC_UNIT],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/service-bc" },
  respite: { first: "online", step1: "提出新北市長照申請，服務種類選「喘息服務」。" + NTPC_FIRST, url: NTPC_APPLY, phones: [NP1966],
    who: "照管專員、個管師、特約單位。",
    later: ["照管專員到家評估", "選擇居家喘息、機構喘息或社區喘息"],
    more: ["居家喘息：照顧服務員到家。機構喘息：短暫住進住宿式長照機構，由機構人員提供二十四小時照顧。社區喘息：白天到日照中心或巷弄長照站，夜間到小規模多機能。", "聘有外籍看護的家庭，外看休假、返鄉或無法工作時，可用短期替代照顧：https://www.careyou.ntpc.gov.tw/w/agecare/service-s"],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/service-g" },
  aids_ltc: { first: "online", extra: true, step1: "先取得長照需要等級 2 級以上（長照申請時服務種類選「輔具服務」「居家無障礙環境改善」），再向新北市輔具資源中心申請；需要評估的，先到輔具需求評估單位開立輔具評估報告書。",
    url: "https://service.ntpc.gov.tw/eservice/Ac110105.action", phones: [{ n: "(02)8286-7045 轉總機 9", tel: "0282867045,9", note: "新北市輔具資源中心" }],
    prep: ["補助申請表（民）表一", "三個月內輔具評估報告書（免評估者免）", "依基準表的證明文件"],
    who: "輔具資源中心、特約廠商。",
    later: ["輔具資源中心審核，通知審核結果", "審核通過後 6 個月內向特約廠商購置或租賃", "撥款到特約廠商提供的帳戶"],
    more: ["資格：實際居住新北市，長照需要等級 2 級以上，且符合其一：65 歲以上、領有身心障礙證明、55 至 64 歲原住民、失智症（新北頁面寫 50 歲以上，依中央長照給付辦法，失智症不限年齡）。", "處理時限：40 天。"],
    src: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110105" },
  aids_disability: { first: "online", step1: "線上用輔具Easy GO App 或網站「線上申請」；或臨櫃到各區公所、新北市輔具資源中心。審核通過前不要購買，未經審核通過者不予補助。",
    where: "各區公所，或新北市輔具資源中心（蘆洲中心：新北市蘆洲區集賢路245號9樓；新店中心：新北市新店區北新路一段281號）",
    prep: ["申請表（民）表一", "三個月內診斷書或輔具評估報告書（免評輔具免附）"],
    phones: [{ n: "(02)8286-7045 分機 101 至 112", tel: "0282867045", note: "新北市輔具資源中心" }],
    who: "輔具資源中心、區公所。",
    later: ["輔具中心審查，寄審核通過通知與請款表單", "審核通過後 6 個月內購置", "請款：檢具請款文件提出請款申請"],
    more: ["資格：領有新北市身心障礙證明。", "時限：總計 40 天（審核 10 日；請款撥款 30 日）。", "每人每二年以補助四項輔具為原則。"],
    src: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110094" },
  transport: { first: "online", step1: "先提出新北市長照申請，服務種類選「交通接送」。" + NTPC_FIRST + "長照需要等級 2 級以上通過後，用預約網站 https://www.ntpc.ltc-car.org/ 預約。", url: NTPC_APPLY, phones: [NP1966],
    who: "照管專員、特約交通單位。",
    later: ["照管專員評估並確認長照等級", "預約前先讀「新北市特約交通使用須知」，乘車前 3 至 14 日預約，服務時間週一至週五 08:30-17:30", "車輛到家接送"],
    more: ["資格：長照需要等級 2 級以上。", "每月補助（第二區）1,840 元（一般戶（第三類）73%、第二類 91%、第一類（低收入戶、中低收入戶）100%）；第四區 2,400 元（一般戶（第三類）79%、第二類 93%、第一類（低收入戶、中低收入戶）100%），第四區為烏來、石碇、坪林、平溪、雙溪、貢寮。超出額度部分自付。", "預約系統操作問題：(03)222-5300 分機 11 或 20。"],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/service-d" },
  foreign_carer: { first: "onsite", mail: true, what: "先證明家人符合資格並向高齡長期照顧處送件，再向勞動部申請招募許可。", step1: "被看護者先到衛福部指定的專業評估醫院評估，或備齊免評文件；再郵寄或到新北市政府高齡長期照顧處臨櫃送件。",
    where: "臨櫃：新北市板橋區英士路192號5樓（本人帶身分證正本，文件正本與影本；非本人洽辦要委託書）。郵寄：220 新北市板橋區英士路192之1號，信封註明「新北市政府高齡長期照顧處（外籍看護工申請）」",
    prep: ["基本資料傳遞單（11501 起適用）", "照顧服務員求才表（115 年 1 月 1 日起適用新版，舊版不受理）", "委託書", "切結書", "相關身分證件影本備查單", "病症暨失能診斷證明書（免評者備免評文件）"],
    phones: [{ n: "(02)7716-3667 轉 15 至 22", tel: "0277163667", note: "週一至週五 08:30-12:30、13:30-17:30" }],
    who: "醫院、高齡長期照顧處外勞業務組、勞動部。",
    later: ["到宅評估（符合條件者）", "向勞動部申請招募許可，家庭看護工雇主可以經由網路線上申辦系統辦理"],
    more: ["到宅評估條件：全癱無法自行下床、需 24 小時使用呼吸器或維生設備、植物人，或領有極重度身心障礙手冊；診斷書與病歷摘要在申請日起 3 個月內。", "到宅評估費用：出診訪視費 2,000 元；診斷證明書 500 元；巴氏量表或 CDR 量表 500 元；交通費實支實付。", "聘有外籍看護的家庭名下不能使用居家服務；家庭托顧的給付額度為照顧及專業服務額度的 30%；外看休假時可用短期替代照顧服務。", REV.foreignWait1966.text, REV.foreignWaitLevel.text],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/apply-caregiver" },
  disability_cert: { first: "online", step1: "線上用社家署身心障礙服務入口網申請；或到戶籍地區公所領「身心障礙鑑定表」，再到合格指定醫療院所鑑定。",
    url: "https://dpws.sfaa.gov.tw/online_apply.jsp", where: "戶籍地區公所",
    prep: ["身分證正反面影本（未滿 14 歲附戶口名簿）", "3 個月內 1 吋半身照 3 張", "印章"],
    phones: [{ n: NT_CERT_PHONE, tel: "0229603456,3620", note: "社會局身心障礙福利科" }],
    who: "區公所、鑑定醫院、社會局身心障礙福利科。",
    later: ["到合格指定醫療院所鑑定", "醫院把鑑定表送衛生局，處理期限 30 天", "區公所製作證明後，另需 7 日通知或郵寄發放"],
    more: ["到宅鑑定條件：全癱無法自行下床、需二十四小時使用呼吸器或維生設備、長期重度昏迷或其他特殊困難，請攜帶相關診斷證明。", REV.disabilityCdr.text, REV.disabilityAssess.text, REV.disabilityRecords.text],
    src: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110022" },
  residential: { what: "查詢住宿式機構名冊；入住後可申請補助。", step1: "先查新北市住宿式機構名冊與衛福部全國機構名冊，再聯絡機構洽詢。",
    later: ["符合資格的住民可申請住宿式服務機構使用者補助"],
    more: ["衛福部全國機構名冊：https://1966.gov.tw/LTC/cp-6443-71027-207.html"],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/Residential" },
  dementia_dx: { first: "phone", step1: "打 1966（新北市失智症共照網單一服務聯繫窗口），或直接到確診醫院；共照中心設有綠色通道諮詢專線。",
    phones: [NP1966],
    who: "共照中心、失智社區服務據點。",
    later: ["就醫確診在醫院現場"],
    more: ["確診醫院名單與電話：https://www.missing.ntpc.gov.tw/w/missing/source_20120917251882227?id=20120917011830741", "失智共同照護中心名稱、地址、電話：https://www.missing.ntpc.gov.tw/w/missing/source_20120416235343870?id=20120415313604038", "失能者的長照服務走長照申請。"],
    src: "https://www.missing.ntpc.gov.tw/w/missing/contact" },
  special_allowance: { first: "onsite", what: "每月 5,000 元，次月 20 日撥入郵局帳戶。", step1: "向戶籍區公所提出申請，區公所送市府審核。", where: "戶籍所在地區公所",
    prep: ["特別照顧津貼申請表（民表一）", "長期照顧服務申請書（民表二）", "查調戶籍資料授權書（民表三）", "照顧者郵局存簿封面影本"],
    phones: [{ n: "1999", tel: "1999", note: "新北市內電話撥 1999" }],
    who: "區公所、長照分站評估人員、社會局。",
    later: ["長照分站評估人員做失能評估，要到重度以上", "函知審查結果", "符合者由市府直接匯入帳戶，次月 20 日撥入郵局帳戶"],
    more: ["受照顧者條件：領有中低收入老人生活津貼、失能經評估為重度以上、實際由家人照顧、設籍並居住新北市。", "照顧者條件：16 歲以上未滿 65 歲、未從事全時工作、設籍並居住新北市。", "時限：30 天。"],
    src: "https://welfare.ntpc.gov.tw/viewService/show/22008?fromOpa=1" },
  bracelet: { first: "online", mail: true, what: "給實際居住新北市、患有智障、自閉症、失智症等心智障礙，或有走失之虞的家人申請，免費；走失時可用手鍊上的編號向社會局查詢家屬的連絡方式。",
    step1: "線上申請；或臨櫃到各區公所、地區社會福利中心、新北市政府聯合服務中心；也可以郵寄。",
    url: "https://service.ntpc.gov.tw/eservice/Ac110012.action",
    where: "各區公所、地區社會福利中心、新北市政府聯合服務中心；郵寄：新北市板橋區中山路一段161號1樓（社會局身心障礙福利科）",
    prep: ["申請表", "身分證影本"],
    fee: "免費申請。",
    phones: [{ n: "(02)29603456 轉 3619", tel: "0229603456,3619", note: "社會局身心障礙福利科" }],
    who: "社會局身心障礙福利科。",
    later: ["臨櫃隨到隨辦；郵寄約 7 天，臨櫃或郵寄領取"],
    more: ["戶籍謄本與身心障礙證明由系統代查。", "對象：實際居住新北市，患有智障、自閉症、失智症等心智障礙，或有走失之虞者。"],
    src: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110012" },
  fingerprint: { first: "phone", what: "失智者、易走失的家人到警察局捺印指紋。", step1: "電話洽警察局刑事鑑識中心，或直接到刑事鑑識中心、各分局偵查隊現場申請。",
    where: "警察局刑事鑑識中心或各分局偵查隊",
    prep: ["本人及申請人身分證", "本人戶口名簿或殘障手冊（現稱身心障礙手冊）"],
    phones: [{ n: "02-80725454 分機 4246", tel: "0280725454,4246", note: "警察局刑事鑑識中心" }],
    who: "警察局鑑識人員。",
    later: ["到現場捺印"],
    more: ["對象：設籍新北市、50 歲以上身心障礙者，或有可能走失的長者。免費。", "團體：累計 10 人以上，由警察局派員到場；照護機構 10 人以上同意，先聯絡中心安排時間地點。"],
    src: "https://lkk.ntpc.gov.tw/home.jsp?id=b9e7bc774ddd8afe" },
  gps: { first: "phone", what: "新北市輔具資源中心可評估是否適用個人衛星定位器。", step1: NT_GPS_STEP1,
    phones: [{ n: "(02)8286-7045 轉 9", tel: "0282867045,9", note: "蘆洲中心" }, { n: "(02)2912-1911 轉 9", tel: "0229121911,9", note: "新店中心" }],
    who: "輔具資源中心。",
    src: "https://atrc.aihsin.ntpc.gov.tw/Service/2" },
  home_medical: { who: "醫師與護理師（個案管理師）。",
    more: ["對象：照管中心評估長照需要等級第 2 至 8 級，使用或預期使用照顧組合的居家失能者。", "由醫師開立長期照護醫師意見書。服務單位見特約單位名冊：" + NTPC_UNIT],
    src: "https://www.careyou.ntpc.gov.tw/w/agecare/HomeDoctor" },
};

/** 16 項服務，每項兩個縣市的資料（臺北來自 SVCS，新北來自 NEWTAIPEI；沒有資料的欄位就是沒有）。 */
export const SERVICES: readonly Service[] = SVCS.map((s) => ({ ...s, city: { taipei: s.city.taipei, newtaipei: NEWTAIPEI[s.id] || {} } }));

/* FEATURE-MAP 結果頁各區塊「不放」：到宅醫療（臺北）、新北衛星定位器補助（官方沒有可執行入口）；營養餐飲本來就不在清單裡 */
export const NOT_LISTED: Record<CityCode, readonly string[]> = { taipei: ["home_medical"], newtaipei: ["gps"] };

/* ===== 逐欄出處 ===== */
/* ===== 逐欄出處（畫面不顯示；check_sources_1108.mjs 逐段核對 checks/fixtures/sources/ 的官方頁面快照） =====
   每一段是 [欄位, 來源代號, 引文]：欄位用空白隔開，表示這段引文支持哪些欄位；引文要逐字出現在該網址的快照裡（忽略空白）。
   欄位裡的電話、金額、時間等數字都要出現在支持它的引文裡。官方寫「A、B 或 C」的選項，畫面上要放在同一項。
   官方頁面原文含有禁用詞（核定、登記等），所以這一段不進禁用詞檢查（lib.mjs 的 outsideRoster 排除 CITES 區塊）。 */
const CITE_URL: Record<string, string> = {
  tpBrSw: "https://dosw.gov.taipei/cp.aspx?n=25900D7F6D4932E5&s=067625AC00AA3553",
  tpBrDm: "https://dementia.gov.taipei/cp.aspx?n=FFFF93D0CD755041",
  tpFp: "https://dementia.gov.taipei/cp.aspx?n=ECEFBC4ECEEC583F",
  tpGps: "https://dementia.gov.taipei/cp.aspx?n=326D6EFD8D6DDF84",
  tpRes: "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44",
  tpAidsLtc: "https://dosw.gov.taipei/cp.aspx?n=743FC7866A1A3F3C",
  tpAllow: "https://dosw.gov.taipei/cp.aspx?n=71A6E290CB53671F",
  tpAidsDis: "https://dosw.gov.taipei/cp.aspx?n=49304F9B0793FFEF",
  tpCert: "https://dosw.gov.taipei/cp.aspx?n=26BB4C5F2992FAFB",
  tpCertDm: "https://dementia.gov.taipei/cp.aspx?n=AEEE350CBA3EEACE",
  tpTrans: "https://dosw.gov.taipei/cp.aspx?n=1847C5A001C1DC3C",
  tpFamily: "https://dosw.gov.taipei/cp.aspx?n=C7C58613FCCDA57E",
  tpDay: "https://dosw.gov.taipei/cp.aspx?n=3E3C1D86A51BF473",
  tpForeign: "https://health.gov.taipei/News_Content.aspx?n=543E5C5FAF8B5828&sms=E13B8A974C8B2833&s=C57836778F22C392",
  tpNewsForeign: "https://health.gov.taipei/News_Content.aspx?n=BB5A41BA1E6CA260&sms=72544237BBE4C5F6&s=810BCFDA21E22239",
  tpDmIndex: "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE",
  tpDmRes: "https://health.gov.taipei/cp.aspx?n=870BBE59CCB616F6&s=50B11534E2BBCD6C",
  tpApply: "https://ltc.health.gov.taipei/tplcPublic/front/applyNormal",
  tpOrgVac: "https://orgvacinqusys.gov.taipei/",
  n1966Care: "https://1966.gov.tw/LTC/cp-6451-69935-207.html",
  n1966Respite: "https://1966.gov.tw/LTC/cp-6454-70075-207.html",
  n1966Med: "https://1966.gov.tw/LTC/cp-6458-70202-207.html",
  n1966Forn: "https://1966.gov.tw/LTC/cp-6460-69943-207.html",
  n1966Trans: "https://1966.gov.tw/LTC/cp-6452-69937-207.html",
  n1966Res: "https://1966.gov.tw/LTC/cp-6457-69925-207.html",
  n1966Centers: "https://1966.gov.tw/LTC/cp-6443-71027-207.html",
  law: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0070059",
  lawT2: "https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000398330&lan=C",
  mol: "https://www.mol.gov.tw/1607/28690/83093/83096/83102/83116/lpsimplelist",
  ntBa: "https://www.careyou.ntpc.gov.tw/w/agecare/service-ba",
  ntBb: "https://www.careyou.ntpc.gov.tw/w/agecare/service-bb",
  ntBc: "https://www.careyou.ntpc.gov.tw/w/agecare/service-bc",
  ntG: "https://www.careyou.ntpc.gov.tw/w/agecare/service-g",
  ntS: "https://www.careyou.ntpc.gov.tw/w/agecare/service-s",
  ntD: "https://www.careyou.ntpc.gov.tw/w/agecare/service-d",
  ntDNotice: "https://www.careyou.ntpc.gov.tw/WebUPD/agecare/service-d/新北市特約交通使用須知1150417.odt",
  ntForeign: "https://www.careyou.ntpc.gov.tw/w/agecare/apply-caregiver",
  ntRes: "https://www.careyou.ntpc.gov.tw/w/agecare/Residential",
  ntMed: "https://www.careyou.ntpc.gov.tw/w/agecare/HomeDoctor",
  ntApply: "https://service.ntpc.gov.tw/eservice/Ac124014.action",
  ntAidsLtc: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110105",
  ntAidsDis: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110094",
  ntCert: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110022",
  ntBr: "https://service.ntpc.gov.tw/eservice/CaseData.action?itemId=110012",
  ntAllow: "https://welfare.ntpc.gov.tw/viewService/show/22008?fromOpa=1",
  ntFp: "https://lkk.ntpc.gov.tw/home.jsp?id=b9e7bc774ddd8afe",
  ntGps: "https://atrc.aihsin.ntpc.gov.tw/Service/2",
  ntDmContact: "https://www.missing.ntpc.gov.tw/w/missing/contact",
  ntDmCc: "https://www.missing.ntpc.gov.tw/w/missing/source_20120416235343870?id=20120415313604038",
  ntDmHosp: "https://www.missing.ntpc.gov.tw/w/missing/source_20120917251882227?id=20120917011830741",
};
/* 常用引文 */
const Q_TP_LINE = "(長照專線：1966)，受理時間：週一至週五 08:30~12:00、13:30~17:30";
const Q_RESPITE_FLOW = "照顧管理專員會安排進行訪視及評估";
const Q_RESPITE_PLAN = "個案管理人員（以下簡稱A單位個管員）與個案及家屬共同討論擬定照顧服務計畫";
const Q_RESPITE_LINK = "由A單位個管員協助連結服務單位提供服務";
const Q_FOREIGN_RULE = "除本辦法另有規定外，長照給付對象聘僱外國人從事家庭幫傭工作、家庭看護工作、中階技術家庭看護工作或依其他法令規定不得重複領取照顧服務補助者，給付附表二照顧及專業服務額度之百分之三十。前項額度應用於附表四居家照顧服務以外之照顧組合。";
const Q_NT_COPAY = "第一類(自行負擔0%)：列冊之低收入戶、中低收入戶，或符合領取中低收入老人生活津貼發給辦法第五條第一項第一款津貼資格者。第二類(自行負擔5%)：非屬前款身分別，符合領取中低收入老人生活津貼發給辦法第五條第一項第二款津貼或身心障礙者生活補助資格者。第三類(自行負擔16%)：前二款以外者。";
const CITES_RAW: Record<CityCode, Record<string, readonly (readonly [string, string, string])[]>> = {
  taipei: {
    home_care: [
      ["what", "n1966Care", "居家服務為受過專業訓練的照顧服務員到家中協助失能者，包含基本身體淸潔、基本日常照顧、測量生命徵象、餵食、餐食照顧、協助沐浴及洗頭、陪同外出或就醫、到宅沐浴車等服務。"],
      ["first step1 url", "tpApply", "(必填)申請服務種類1.居家服務2.日間照顧服務"],
      ["phones", "tpTrans", Q_TP_LINE],
      ["who later", "n1966Respite", Q_RESPITE_FLOW],
      ["who later", "n1966Respite", Q_RESPITE_PLAN],
      ["later", "n1966Respite", Q_RESPITE_LINK],
      ["more", "n1966Forn", "經縣市政府長期照顧管理中心照顧管理專員評估為長期照顧需要等級第2級(含)以上者"],
      ["more", "law", Q_FOREIGN_RULE],
    ],
    day_care: [
      ["what", "n1966Care", "失能或失智長輩在白天時間就近至日間照顧中心接受服務，服務內容除了長輩在生活上需要的基本照顧、餐飲服務及從住家到日照中心的交通接送服務外，還包含促進長輩活動及社交能力的健康促進、文康休閒等活動"],
      ["first step1 url", "tpApply", "(必填)申請服務種類1.居家服務2.日間照顧服務"],
      ["phones", "tpDay", Q_TP_LINE],
      ["who later", "n1966Respite", Q_RESPITE_FLOW],
      ["who later", "n1966Respite", Q_RESPITE_PLAN],
      ["later", "n1966Respite", Q_RESPITE_LINK],
      ["more", "tpDay", "長照需要等級第2級（含）以上，且須經長期照顧管理中心評估核定使用本市老人日間照顧服務機構"],
      ["more", "n1966Trans", "接（送）長照給付對象居家至社區式服務"],
      ["more", "n1966Trans", "適用長照給付對象住家與社區式服務類長照機構之距離十公里以內者，超過十公里所需費用由長照給付對象自行負擔。"],
    ],
    family_care: [
      ["what", "n1966Care", "家庭托顧係提供長照服務對象於家庭托顧人員住所（托顧家庭）接受身體及日常生活照顧服務"],
      ["first step1 phones who", "tpFamily", "請先聯繫本局受託單位社團法人中華民國士林靈糧堂社會福利協會（02-28930563）參訪托顧家庭"],
      ["who later", "tpFamily", "倘需本項服務，請再向本市長期照顧管理中心申請失能評估"],
      ["later", "tpApply", "(必填)申請服務種類1.居家服務2.日間照顧服務3.家庭托顧服務"],
      ["more", "tpFamily", "並經長期照顧管理中心派員實際「照顧管理評估量表」評估後，CMS 達到第 2級以上者。"],
      ["more", "n1966Trans", "接（送）長照給付對象居家至社區式服務"],
      ["more", "n1966Trans", "適用長照給付對象住家與社區式服務類長照機構之距離十公里以內者，超過十公里所需費用由長照給付對象自行負擔。"],
    ],
    respite: [
      ["what", "n1966Respite", "居家喘息：藉由受過訓練之照顧服務員至個案家中，提供個案身體照顧服務"],
      ["what", "n1966Respite", "機構喘息：個案至住宿式長照機構接受短暫照顧、停留"],
      ["what", "n1966Respite", "社區喘息：個案白天至日間照顧中心/巷弄長照站或於夜間至小規模多機能服務中心"],
      ["first step1 url", "tpApply", "(必填)申請服務種類1.居家服務2.日間照顧服務3.家庭托顧服務4.社區式照顧服務5.專業服務6.交通接送服務7.輔具及居家無障礙改善服務8.喘息服務"],
      ["step1", "n1966Respite", "申請方法可電話直撥1966長照服務專業"],
      ["phones", "tpTrans", Q_TP_LINE],
      ["who later", "n1966Respite", Q_RESPITE_FLOW],
      ["who later", "n1966Respite", Q_RESPITE_PLAN],
      ["who later", "n1966Respite", "民眾若有喘息服務需求時，可向A單位個管員提出，由A單位個管員協助連結服務單位提供服務"],
      ["more", "n1966Respite", "經照顧管理專員評估符合為失能等級為2-8級者"],
      ["more", "lawT2", "第二級 10,020 1,680 1,840 2,000 2,400 40,000 60,000 32,340"],
      ["more", "lawT2", "第七級 32,090 48,510"],
      ["more", "tpNewsForeign", "運用「喘息服務」、「短期照顧服務」：外籍看護工休假，由本國籍照顧服務員協助照顧失能、失智的家人，也讓照顧者得以獲得休息。"],
    ],
    aids_ltc: [
      ["what", "tpAidsLtc", "提供居住本市且失能等級2級以上之失能者，長期照顧輔具購置、租賃及居家無障礙環境改善等服務。"],
      ["first step1 url", "tpApply", "7.輔具及居家無障礙改善服務8.喘息服務"],
      ["step1 phones", "tpTrans", Q_TP_LINE],
      ["who later", "tpAidsLtc", "需先洽本市輔具中心，由專業評估人員依申請人之身體狀況與需求進行輔具評估，並開立輔具評估報告書及結果通知書予申請人，申請人再依據評估報告書建議使用之輔具項目至本市輔具特約門市進行購置，僅需付自負額予輔具特約廠商"],
      ["later", "tpAidsLtc", "若個案有居家無障礙環境改善需求，需於聯繫本市輔具中心開立輔具評估報告書及長期照顧輔具評估結果通知書前，備妥住宅證明"],
      ["more", "tpAidsLtc", "輔具及居家無障礙環境改善服務(E、F碼)給付額度以每人每3年4萬元為原則。"],
      ["more", "lawT2", "第二級 10,020 1,680 1,840 2,000 2,400 40,000 60,000 32,340"],
      ["more", "tpAidsLtc", "提供居住本市且失能等級2級以上之失能者"],
      ["more", "tpAidsLtc", "（一） 65歲以上老人。（二） 領有身心障礙證明者。（三） 55歲以上原住民。（四） 失智症者。（五） 評估期間符合衛生福利部中央健康保險署公告之急性後期整合照護計畫之收案對象。"],
    ],
    aids_disability: [
      ["what step1", "tpAidsDis", "請先經醫師診斷、治療師評估後，需先向社會局提出申請。若已先購買輔具者，將無法獲得補助。"],
      ["first step1 where who", "tpAidsDis", "本局委託之輔具中心，可提供開立輔具評估報告書之服務"],
      ["prep", "tpAidsDis", "A.申請核定(第一階段)：1.申請書。（可至臺北市政府社會局網站dosw.gov.taipei下載）2.國民身分證。（正本現場查驗後歸還）3.3個月內身心障礙鑑定醫院醫師診斷證明書正本。（註明症狀及所須輔具名稱）4.3個月內輔具評估報告書"],
      ["phones", "tpBrSw", "市話手機直撥1999(外縣市 02-2720-8889)轉以下各分機號碼"],
      ["phones", "tpBrSw", "身心障礙者福利科1358、1617、6964"],
      ["later who", "tpAidsDis", "由社會局核定後，始可依其同意核定內容購買，並於購買輔具後，再向社會局核銷請款。"],
      ["later", "tpAidsDis", "4.社會局核定公文日期起6個月內之購買憑證"],
      ["more", "tpAidsDis", "設籍臺北市，且最近1年居住國內達183日，並領有本市核(換、補)發或註記之身心障礙證明者。"],
      ["more", "tpAidsDis", "本補助共計補助242項輔助器具"],
      ["more", "tpAidsDis", "每人每2年以申請4項輔具補助為限"],
    ],
    transport: [
      ["what more", "tpTrans", "限定使用於照顧計畫中之往(返)居家至醫療院所就醫、定期式復健或透析治療之交通接送"],
      ["first step1 url", "tpApply", "6.交通接送服務7.輔具及居家無障礙改善服務"],
      ["step1 phones", "tpTrans", Q_TP_LINE],
      ["who later", "tpTrans", "實際居住本市且經長期照顧管理中心評估並核定長照需要等級第2級以上交通接送服務之對象"],
      ["later", "tpTrans", "長照交通預約訂車平台預約網址：https://tpeltct.dosw.gov.taipei/"],
      ["later", "tpTrans", "長照交通預約訂車平台預約LINE@：@taipeicareride"],
      ["later", "tpTrans", "使用者至遲須於使用前一日向交通接送服務單位預約叫車"],
      ["later who", "tpTrans", "起迄點其中一端需為使用者之居所，另一端需為醫院或診所。"],
      ["more", "tpTrans", "3.每月給付額度最高為1,680元。4.每趟分攤標準：(1)長照低收入戶：補助100%，部分負擔0%。(2)長照中低收入戶：補助90%，部分負擔10%。(3)長照一般戶：補助70%，部分負擔30%。(4)超出給付額度部分，由使用者負擔。"],
      ["more", "ntBa", Q_NT_COPAY],
    ],
    foreign_carer: [
      ["what", "tpForeign", "多元認定免經病症暨失能診斷證明書專業評估：請攜帶相關文件至臺北市政府衛生局提出申請"],
      ["what later", "mol", "家庭看護工雇主可以經由網路線上申辦系統，申辦外國人各類招募許可、聘僱許可、轉出及資料異動等聘僱外國人相關申請案。"],
      ["first step1 prep who", "tpForeign", "「申請聘僱外國人從事家庭看護工作之專業評估被看護者醫療機構」進行身體診斷評估，由醫院協助填寫傳遞單並將整份評估表掛號郵寄至臺北市政府衛生局。"],
      ["step1 prep", "tpForeign", "本局有關外籍看護工免評案件，可選擇以【掛號郵寄】或【臨櫃】方式擇一申請辦理。"],
      ["where", "tpForeign", "1.郵寄地址：臺北市信義區市府路1號西南區2樓(臺北市政府衛生局外籍看護申審業務收)。2.臨櫃辦理：本府市政大樓1樓北區聯合服務中心。"],
      ["phones", "tpForeign", "4.諮詢專線：1999(外縣市請撥02-27208889)轉1865至1868"],
      ["phones", "tpForeign", "5.諮詢時間：周一至周五 上午8時30分至12時；下午1時30分至5點30分。"],
      ["more", "n1966Forn", "可申請專業服務、交通接送、輔具及居家無障礙環境改善服務、到宅沐浴車服務以及喘息服務等"],
      ["more", "n1966Forn", "經縣市政府長期照顧管理中心照顧管理專員評估為長期照顧需要等級第2級(含)以上者"],
    ],
    disability_cert: [
      ["what step1 where who", "tpCertDm", "您可於備齊文件後向本市任一區公所社會課提出申請，填寫「臺北市身心障礙證明申請表」，由區公所發給「身心障礙者鑑定表」後，至指定之鑑定醫療機構辦理鑑定"],
      ["first step1 alsoUrl where", "tpCertDm", "（若不方便親自至區公所辦理申請，可郵寄申請，請逕洽戶籍所在地區公所社會課）"],
      ["step1", "tpCertDm", "請逕至衛生福利部社會及家庭署身心障礙服務入口網（網址：https://dpws.sfaa.gov.tw/）"],
      ["alsoUrl", "ntCert", "https://dpws.sfaa.gov.tw/online_apply.jsp"],
      ["prep more", "tpCert", "一、初次鑑定者：(1)申請書(2)國民身分證正背面影本（未滿14歲者得檢附戶口名簿影本）(3)印章（未攜帶者得以簽名為之）(4)最近3個月內1吋半身照片3張。"],
      ["phones", "tpBrSw", "市話手機直撥1999(外縣市 02-2720-8889)轉以下各分機號碼"],
      ["later", "tpCert", "經本府衛生局及社會局完成審查後，將由戶籍地區公所發文通知鑑定結果"],
      ["later", "tpCertDm", "經鑑定符合行政院衛生福利部所定「身心障礙等級」者，由區公所主動核發身心障礙證明"],
    ],
    residential: [
      ["what first step1 url", "tpOrgVac", "本資訊每月更新一次，詳細可用床位請洽該機構"],
      ["what later", "n1966Res", "針對符合資格之住宿式機構住民提供補助"],
      ["phones who later", "tpRes", "聯絡電話 1999(外縣市02-27208889)轉1571"],
      ["who later", "tpRes", "入住老人福利機構者請洽老人福利科入住護理之家請洽衛生局長期照護科"],
      ["more", "n1966Res", "住宿式服務機構使用者補助方案各縣市服務窗口"],
    ],
    dementia_dx: [
      ["what who later more", "tpDmIndex", "協助未確立診斷之疑似個案完成就醫診斷與醫療照護；提供失智症及照顧者照顧技巧諮詢服務、追蹤長照或醫療相關服務使用情形，及視個案及照顧者之需求輔導轉介適切資源接受服務等。"],
      ["what more", "tpDmIndex", "提供極輕度至輕度失智者(或併有BPSD)之認知促進、緩和失智課程、安全看視及社會參與等服務，並針對失智者之照顧者，提供照顧者支持團體及照顧者照顧訓練課程。"],
      ["first step1 phones who", "tpDmRes", "臺北市政府衛生局透過健康服務中心、失智共同照護中心、失智社區服務據點以及社區在地長照資源"],
      ["step1 phones", "tpDmRes", "或撥單一窗口:1999(外縣市請撥02-2720-8889)轉1875詢問。"],
      ["more", "tpDay", Q_TP_LINE],
    ],
    special_allowance: [
      ["what", "tpAllow", "接受政府委派居家服務機構每月至家中至少進行一次督導者，補助照顧者每月5,000元。"],
      ["first step1 url", "tpAllow", "*連結至申請案件專區[https://service.taipei/case-detail/AI032]"],
      ["phones", "tpAllow", "市話手機直撥1999(外縣市 02-2720-8889)轉以下各分機號碼"],
      ["phones", "tpBrSw", "老人福利科6966~6968"],
      ["prep more", "tpAllow", "1.照顧者及受照顧者之國民身分證正、背面影本。2.受照顧者失能程度經日常生活活動功能量表評估為重度以上之證明。3.照顧者之郵局存摺封面影本1份。"],
      ["who later", "tpAllow", "並接受政府委派居家服務機構每月至家中至少進行一次督導者"],
      ["later more", "tpAllow", "失能程度經本局指定或委託之評估單位（人員）作日常生活活動功能量表評估為重度以上，且實際由家人照顧。"],
      ["more", "tpAllow", "受照顧者：（1）領有中低收入老人生活津貼。（2）未接受機構收容安置、居家服務、未僱用看護（傭）"],
      ["more", "tpAllow", "年滿16歲，未滿65歲"],
      ["more", "tpAllow", "未從事全時工作，且實際負責照顧受照顧者。（4）與受照顧者設籍及實際居住於本市。"],
    ],
    bracelet: [
      ["what", "tpBrSw", "服務對象 設籍並實際居住於本市之有走失之虞(詳備註1)者。"],
      ["what more", "tpBrDm", "0800-056789(24小時免付費電話)。如疑似有使用人走失情境,服務中心由通報者告知手號碼,即可查詢其詳細資料,並速聯家屬。"],
      ["first step1 who", "tpBrSw", "請備妥應備文件後郵寄或親洽中華民國老人福利推動聯盟(地址：臺北市大同區長安西路205號2樓，電話：02-2597-1700)申請。"],
      ["step1", "tpBrSw", "另可洽本市合作發放手鍊之醫療院所(失智共同照護中心)或洽本市老人服務中心、社會福利服務中心、社會局身心障礙者福利科及老人福利科等，代為收件"],
      ["where phones", "tpBrSw", "地址：臺北市大同區長安西路205號2樓，電話：02-2597-1700"],
      ["sites", "tpBrSw", "大安社福中心(電話：02-2700-0960)士林社福中心(電話：02-2835-0247)信義社福中心(電話：02-2761-6515)萬華老服中心(電話：02-2361-0666)中山老服中心(電話：02-2542-0006)北投老服中心(電話：02-2893-0572)"],
      ["prep", "tpBrSw", "應備文件 1.身心障礙證明(手冊)、醫師診斷證明書或失蹤查尋人口登記聯單"],
      ["prep", "tpBrSw", "2.申請書3.使用人身分證正反面影本"],
      ["prep", "tpBrDm", "B.三位聯絡人電話、通訊地址等聯絡資料"],
      ["form", "tpBrSw", "長者預防走失手鍊申請書"],
      ["fee", "tpBrSw", "3. 經審符合服務對象(註)申請資格者，由政府全額補助手鍊製作工本費250元及檔案管理費每年500元，未符合(註)申請資格者可自費申請。"],
      ["phones", "tpBrDm", "0800-056789(24小時免付費電話)"],
      ["later", "tpBrDm", "A郵寄方式：以掛號寄回(附掛回郵信封需足36元郵票)B.親自領取：以電話通知前來領取。"],
      ["more", "tpBrSw", "註:走失之虞係指領有智能障礙、精神障礙、自閉症、失智症之身心障礙證明(手冊)、醫師診斷證明書或曾失蹤有查尋人口登記聯單者。"],
      ["more", "tpBrDm", "※再申請之處理程序：因手鍊遺失或毀損需重新製作，酌收工本費250元。"],
    ],
    fingerprint: [
      ["what first step1", "tpFp", "逕向警察局各分局「鑑識小隊」或警察局刑事鑑識中心申請"],
      ["where who", "tpFp", "逕向警察局各分局「鑑識小隊」或警察局刑事鑑識中心申請"],
      ["prep", "tpFp", "應備文件：身分證、身心障礙證明、健保卡等可供證明身分之文件"],
      ["more", "tpFp", "申請人：本人、家屬或監護人"],
      ["later more", "tpFp", "團體捺印指紋卡10人以上，逕向警察機關申請。"],
    ],
    gps: [
      ["what step1 where who", "tpGps", "先洽本市的輔具評估中心進行評估，待評估通過後，將評估書與相關證件（身分證、戶口名簿等）送本市輔具中心取得資格核定公文。"],
      ["first where who", "tpGps", "補助對象須設籍且實際居住本市，經地區型以上醫院診斷為失智症者，並先向臺北市政府社會局身心障礙者福利科申請核定。"],
      ["prep more", "tpGps", "將評估書與相關證件（身分證、戶口名簿等）送本市輔具中心取得資格核定公文。"],
      ["later", "tpGps", "憑此公文可在六個月內自行購買符合規範的GPS個人衛星定位器購買後攜帶該產品保固書、發票、與廠商功能符合證明文件，送本市輔具中心申請撥款。"],
      ["later", "tpGps", "取得核定公文後6個月內自行購買符合規範之GPS個人衛星定位器。"],
      ["more", "tpGps", "補助對象須設籍且實際居住本市，經地區型以上醫院診斷為失智症者"],
    ],
    home_medical: [
      ["what who more", "n1966Med", "由醫師開立長期照護醫師意見書，提出長照醫事照護意見，並由醫師及護理師(個案管理師)進行失能個案健康及慢性病管理"],
    ],
  },
  newtaipei: {
    home_care: [
      ["what", "ntBa", "居家服務為受過專業訓練的照顧服務員到家中協助失能者，包含基本身體淸潔、基本日常照顧、測量生命徵象、餵食、餐食照顧、協助沐浴及洗頭、陪同外出或就醫、到宅沐浴車…等服務。"],
      ["first step1 url", "ntBa", "長照申請[https://service.ntpc.gov.tw/eservice/Ac124014.action]"],
      ["step1", "ntApply", "照顧服務(居家服務/日間照顧/家庭托顧)"],
      ["step1 phones", "ntBa", "長照服務專線[tel:1966]"],
      ["who later", "ntBa", "照管中心經評估認符合給付長照服務資格及其失能程度，核定長照需要等級及長照服務給付額度。"],
      ["later", "ntBa", "居家服務為受過專業訓練的照顧服務員到家中協助失能者"],
      ["more", "ntBa", "依據長期照顧服務申請及給付辦法規定，因身心失能，且符合下列資格之一者，可申請長照服務：65歲以上。但具原住民身分者，為55歲以上。領有身心障礙證明。失智症。評估期間符合衛生福利部中央健康保險署公告之急性後期整合照護計畫之收案對象。"],
      ["more", "ntBa", "聘僱外國人從事家庭幫傭工作、家庭看護工作、中階技術家庭看護工作或依其他法令規定不得重複領取照顧服務補助者，不符合居家服務補助對象。"],
      ["more", "ntBa", Q_NT_COPAY],
    ],
    day_care: [
      ["what later", "ntBb", "失能或失智者於白天至日間照顧中心接受照顧，內容含基本生活照顧、餐飲服務、健康促進與社交活動，並提供家屬照顧指導與諮詢；同時可安排住家與日照中心之往返接送服務。"],
      ["first step1 url", "ntBa", "長照申請[https://service.ntpc.gov.tw/eservice/Ac124014.action]"],
      ["step1", "ntApply", "照顧服務(居家服務/日間照顧/家庭托顧)"],
      ["step1 phones", "ntBa", "長照服務專線[tel:1966]"],
      ["who later", "ntBa", "照管中心經評估認符合給付長照服務資格及其失能程度，核定長照需要等級及長照服務給付額度。"],
      ["more", "ntBc", "全日住宿式服務及團體家屋服務之服務使用者，由中央主管機關另依法令規定提供照顧，不適用本辦法。"],
      ["more", "ntBc", "可使用家庭托顧服務，惟其給付額度仍僅給付「照顧及專業服務額度」之30%。"],
      ["more", "law", Q_FOREIGN_RULE],
      ["more", "ntBc", Q_NT_COPAY],
    ],
    family_care: [
      ["what later", "ntBc", "提供長照服務對象於家庭托顧人員住所（托顧家庭）接受身體及日常生活照顧服務，如同保母在自己的家裡照顧幼兒一樣"],
      ["first step1 url", "ntBa", "長照申請[https://service.ntpc.gov.tw/eservice/Ac124014.action]"],
      ["step1", "ntApply", "照顧服務(居家服務/日間照顧/家庭托顧)"],
      ["step1 phones", "ntBa", "長照服務專線[tel:1966]"],
      ["who later", "ntBa", "照管中心經評估認符合給付長照服務資格及其失能程度，核定長照需要等級及長照服務給付額度。"],
      ["more", "ntBc", "可使用家庭托顧服務，惟其給付額度仍僅給付「照顧及專業服務額度」之30%。"],
      ["more", "ntBc", "特約單位名冊請點我[https://www.careyou.ntpc.gov.tw/w/agecare/unit]"],
    ],
    respite: [
      ["what more", "ntG", "喘息服務提供下列三種服務方式，民眾可依需要選擇適合之喘息服務模式使用。居家喘息：藉由受過訓練之照顧服務員至個案家中"],
      ["what more later", "ntG", "機構喘息：個案至住宿式長照機構接受短暫照顧、停留，由機構工作人員提供二十四小時之照顧"],
      ["what more", "ntG", "社區喘息：個案白天至日間照顧中心/巷弄長照站或於夜間至小規模多機能服務中心"],
      ["first step1 url", "ntBa", "長照申請[https://service.ntpc.gov.tw/eservice/Ac124014.action]"],
      ["step1", "ntApply", "喘息服務（居家喘息/日照喘息/機構喘息/小規模多機能夜間喘息/巷弄長照站臨托)"],
      ["step1 phones", "ntBa", "長照服務專線[tel:1966]"],
      ["who later", "ntBa", "照管中心經評估認符合給付長照服務資格及其失能程度，核定長照需要等級及長照服務給付額度。"],
      ["more", "ntS", "聘僱外籍看護工家庭短期替代照顧服務(S碼)"],
      ["more", "ntG", "service-s"],
    ],
    aids_ltc: [
      ["what", "ntAidsLtc", "長期照顧輔具服務及居家無障礙環境改善服務補助"],
      ["first step1 url", "ntAidsLtc", "申請人經長照中心評估長照需要等級達第2級以上，並至輔具需求評估單位開立輔具評估報告書後（無須評估者免），向本市輔具中心提出申請。"],
      ["step1", "ntApply", "居家無障礙環境改善輔具服務"],
      ["phones step1", "ntAidsLtc", "聯絡電話:(02)8286-7045轉總機9"],
      ["prep", "ntAidsLtc", "(一)新北市政府社會局長期照顧【輔具服務及居家無障礙環境改善服務】補助申請表【(民)表一】。"],
      ["prep", "ntAidsLtc", "三個月內輔具評估報告書(若所申請之輔具免經輔具需求評估則免附)。(三)其餘相關證明文件依「身心障礙者輔具費用補助基準表」規定檢附。"],
      ["who later", "ntAidsLtc", "承辦單位:新北市政府社會局新北市輔具資源中心"],
      ["later", "ntAidsLtc", "新北市輔具資源中心寄發核定通知"],
      ["later", "ntAidsLtc", "請於取得核定通知後6個月內，依核定項目檢具相關請款文件，向特約廠商購置或租賃所需輔具。"],
      ["later", "ntAidsLtc", "交付方式：特約廠商提供之帳戶。"],
      ["more", "ntAidsLtc", "身心失能者實際居住新北市，並經新北市長期照顧管理中心評估長照需要等級達第2級以上者，且符合下列情形之一：（一）65歲以上老人。（二）領有身心障礙證明。（三）55歲至64歲原住民。（四）50歲以上失智症。"],
      ["more", "law", "三、失智症。"],
      ["more", "ntAidsLtc", "處理期限：40天"],
    ],
    aids_disability: [
      ["what", "ntAidsDis", "持有新北市身心障礙證明 ，符合補助對象即可申請。"],
      ["first step1", "ntAidsDis", "申請對象：身心障礙者直接向各區公所或本市輔具資源中心申辦。"],
      ["step1", "ntAidsDis", "輔具補助皆須經核定始得購置輔具，未經核定者不予補助。"],
      ["step1 later", "ntAidsDis", "https://atrc.easygo.ntpc.gov.tw/login"],
      ["where phones", "ntAidsDis", "新北市輔具資源中心：(02)8286-7045，傳真：(02)8286-7245，地址：新北市蘆洲區集賢路245號9樓"],
      ["where phones", "ntAidsDis", "新北市輔具資源新店中心:(02)2912-1911，傳真:(02)2912-8400，地址:新北市新店區北新路一段281號"],
      ["phones", "ntAidsDis", "聯絡電話:(02)8286-7045分機101至112或轉總機9"],
      ["prep", "ntAidsDis", "(一)新北市政府社會局輔具補助申請表【(民)表一】。(二)輔具補助基準表所定各補助項目之三個月內診斷書或輔具評估報告書(若所申請之輔具免經輔具需求評估則免附)。"],
      ["who later", "ntAidsDis", "新北市輔具資源中心寄發核定通知（內含新北市政府社會局輔具補助核定結果通知書、新北市政府社會局輔具補助請款表(含切結書及領據)、新北市政府社會局申請輔具補助應備文件檢查表）予申請人，申請人即可購置核定補助之輔具。"],
      ["later", "ntAidsDis", "請於取得核定通知後6個月內依核定項目購置所需輔具，並檢具相關請款文件後提出請款申請。"],
      ["more", "ntAidsDis", "持有新北市身心障礙證明 ，符合補助對象即可申請。"],
      ["more", "ntAidsDis", "1.申請及核定階段：輔具中心審查及核定，共10日。2.請款及撥款階段：輔具中心或公所初審4日；社會局於12日內完成複審，並於複審完畢通過後14日內撥款，共30日"],
      ["more", "ntAidsDis", "處理期限：40天"],
      ["more", "ntAidsDis", "3.身心障礙者每人每二年以補助四項輔具為原則。"],
    ],
    transport: [
      ["what more", "ntD", "往（返）居家至醫療院所就醫、定期式復健或透析治療之交通接送"],
      ["first step1 url", "ntBa", "長照申請[https://service.ntpc.gov.tw/eservice/Ac124014.action]"],
      ["step1", "ntApply", "交通接送"],
      ["step1 later", "ntDNotice", "請乘車前3-14日提前預約，服務時間週一至週五上午08：30~17：30，實際居住本市且符合長照需要等級新北市第二類-第2級（含）以上者或新北市第四類-第2級（含）以上者"],
      ["step1 later", "ntDNotice", "https://www.ntpc.ltc-car.org/"],
      ["step1 phones", "ntBa", "長照服務專線[tel:1966]"],
      ["who later", "ntD", "預約交通服務前請務必參閱: 附件:新北市特約交通使用須知"],
      ["later", "ntD", "＊長照需要等級經長期照顧管理中心評定為2級以上可以使用"],
      ["more", "ntD", "＊長照需要等級經長期照顧管理中心評定為2級以上可以使用"],
      ["more", "ntD", "第二區1840元/月73%27%91%9%100%0%第四區2400元/月79%21%93%7%100%0%"],
      ["more", "ntBa", Q_NT_COPAY],
      ["more", "ntD", "＊第四區為居住新北市偏區：烏來區、石碇區、坪林區、平溪區、雙溪區、貢寮區共6區"],
      ["more", "ntDNotice", "如系統操作有任何問題，可致電詢問系統廠商（03）2225300分機11或20"],
    ],
    foreign_carer: [
      ["what", "ntForeign", "外籍看護申審"],
      ["what later", "mol", "家庭看護工雇主可以經由網路線上申辦系統，申辦外國人各類招募許可、聘僱許可、轉出及資料異動等聘僱外國人相關申請案。"],
      ["first step1", "ntForeign", "「申請聘僱外國人從事家庭看護工作之專業評估被看護者醫療機構」進行身體診斷評估，由醫院協助填寫傳遞單並將整份評估表掛號郵寄至新北市政府高齡長期照顧處。"],
      ["step1 where", "ntForeign", "為便利民眾辦理申請外籍看護工申審前置作業，開放郵寄收件【郵寄地址：新北市板橋區英士路192-1號，註明新北市政府高齡長期照顧處（外籍看護工申請）】。"],
      ["where", "ntForeign", "衛生所5樓（新北市板橋區英士路192號5樓），聯絡電話：(02)7716-3667分機15-22"],
      ["where", "ntForeign", "欲臨櫃辦理者請自行備妥身分證正本及正反面影本、相關文件正本及影本"],
      ["where", "ntForeign", "郵寄地址：220新北市板橋區英士路192之1號 新北市政府高齡長期照顧處收(信封上請註明「申請外籍看護工專用」)"],
      ["where", "ntForeign", "*非申請人親洽需檢附委託書"],
      ["prep", "ntForeign", "01申請聘僱外籍看護工基本資料傳遞單(11501起適用)"],
      ["prep", "ntForeign", "因應新制，自115年1月1日起適用新版求才登記表、委託書及切結書，舊版本將不受理，請使用新版本申請。"],
      ["prep", "ntForeign", "03委託書"],
      ["prep", "ntForeign", "04切結書"],
      ["prep", "ntForeign", "05相關身分證件影本備查單"],
      ["prep", "ntForeign", "06病症暨失能診斷證明書(1121015起適用)"],
      ["prep", "ntForeign", "多元認定免經病症暨失能診斷證明書專業評估（D、Q、E、J、K、R、S、T、V、U類）：請郵寄或攜帶相關文件至新北市政府高齡長期照顧處提出申請"],
      ["phones", "ntForeign", "辦理外籍看護工相關業務時間：週一至週五08:30-12:30及13:30-17:30（國定假日除外）"],
      ["phones", "ntForeign", "聯絡電話：(02)7716-3667分機15-22"],
      ["who", "ntForeign", "聯絡電話(02)77163667轉15-22(外勞業務組)"],
      ["more later", "ntForeign", "服務對象：實際居住在本 市，且符合下列條件之一者：全癱無法自行下床需24小時使用呼吸器或維生設備植物人領有極重度身心障礙手冊者"],
      ["more", "ntForeign", "上述診斷書與病歷摘要，需於申請日起3個月內提出到宅評估"],
      ["more", "ntForeign", "出診訪視費(1名醫師及另1名醫事人員)：2000元評估鑑定費：病症暨失能診斷證明書500元及巴氏量表或 CDR量表500元交通費：來回計程車資，實支實付。"],
      ["more", "ntBa", "聘僱外國人從事家庭幫傭工作、家庭看護工作、中階技術家庭看護工作或依其他法令規定不得重複領取照顧服務補助者，不符合居家服務補助對象。"],
      ["more", "ntBc", "可使用家庭托顧服務，惟其給付額度仍僅給付「照顧及專業服務額度」之30%。"],
      ["more", "ntS", "聘僱外籍看護工家庭短期替代照顧服務(S碼)"],
    ],
    disability_cert: [
      ["what", "ntCert", "經衛生福利部指定醫院合格醫師鑑定，符合身心障礙證明核發標準者。"],
      ["first step1 url", "ntCert", "https://dpws.sfaa.gov.tw/online_apply.jsp"],
      ["step1 where later", "ntCert", "1.檢附應備文件至各區公所領取1份身心障礙鑑定表2.至合格指定醫療院所申請鑑定"],
      ["where", "ntCert", "交付方式：戶籍地區公所發放"],
      ["prep", "ntCert", "一、申請人之國民身分證正背面影本（未滿14歲未請領國民身分證者檢附戶口名簿）。二、申請人之3個月內1吋半身照片3張。三、申請人印章。"],
      ["phones", "ntCert", "聯絡電話:(02)2960-3456 分機3620、3792、3644；(02)29597121分機19、22"],
      ["who", "ntCert", "承辦單位:新北市政府社會局身心障礙福利科"],
      ["later", "ntCert", "處理期限：30天備 註：*處理天數係自申請人至醫院完成鑑定流程後，醫院將鑑定表送出至新北市政府衛生局起算。*另區公所完成身心障礙證明製作後尚需7日進行通知或郵寄發放。"],
      ["more", "ntCert", "七、如欲申請到宅鑑定，請攜帶足資證明(1)全癱無法自行下床、(2)需二十四小時使用呼吸器或維生設備、(3)長期重度昏迷或(4)其他特殊困難"],
    ],
    residential: [
      ["what step1 more", "ntRes", "新北市住宿式機構名冊請參考附件"],
      ["step1 more", "ntRes", "衛福部公告全國資料(另開新頁)"],
      ["more", "ntRes", "https://1966.gov.tw/LTC/cp-6443-71027-207.html"],
      ["what later", "n1966Res", "針對符合資格之住宿式機構住民提供補助"],
    ],
    dementia_dx: [
      ["what who later", "ntDmContact", "單一服務聯繫窗口1966"],
      ["first step1 phones", "ntDmContact", "單一服務聯繫窗口1966"],
      ["step1 who", "ntDmCc", "失智共照中心綠色通道諮詢專線"],
      ["step1 later", "ntDmHosp", "失智確診醫院"],
      ["more", "ntDmHosp", "失智確診醫院"],
      ["more", "ntDmCc", "失智共照中心綠色通道諮詢專線"],
      ["more", "ntDmContact", "單一服務聯繫窗口1966"],
    ],
    special_allowance: [
      ["what", "ntAllow", "補助金額：符合資格者每月補助照顧者5,000元。二、每月津貼於次月20日撥入照顧者郵局帳戶內。"],
      ["first step1 where", "ntAllow", "1.至本市境內各區公所提出申請，送府審核。"],
      ["phones", "ntAllow", "連絡電話：本市境內1999，(02)2960-3456 # 3745"],
      ["prep", "ntAllow", "一、新北市○○區中低收入老人特別照顧津貼申請表【(民)表一】。二、新北市政府長期照顧服務申請書【(民)表二】。三、新北市政府查調戶籍資料申請授權書【(民)表三】。四、照顧者郵局存簿封面影本。"],
      ["who later", "ntAllow", "2.經本府長期照顧管理中心各分站之評估人員作失能評估。"],
      ["who later", "ntAllow", "1.將審查結果函知民眾。2.經審查符合補助資格者，本補助款項由本府逕撥匯至申請人帳戶。"],
      ["later more", "ntAllow", "受照顧者失能程度經本府指定或委託之評估單位人員作日常生活活動功能量表評估為重度以上，且實際由家人照顧。"],
      ["later", "ntAllow", "每月津貼於次月20日撥入照顧者郵局帳戶內"],
      ["more", "ntAllow", "一、受照顧者須領有中低收入老人生活津貼。二、受照顧者未接受機構收容安置、居家服務、未僱用看護(傭)"],
      ["more", "ntAllow", "(一)年滿16歲，未滿65歲"],
      ["more", "ntAllow", "(三)未從事全時工作，且實際負責照顧受照顧者。(四)與受照顧者設籍及實際居住於本市。"],
      ["more", "ntAllow", "處理期限：30天"],
    ],
    bracelet: [
      ["what fee", "ntBr", "凡實際居住本市患有智障、自閉症、失智症等心智障礙者或有走失之虞者，皆可免費提出申請一具特殊編號之手鍊，走失時，可藉由該編號向社會局查詢家屬之連絡方式。"],
      ["first step1 url", "ntBr", "預防走失手鍊"],
      ["step1 where", "ntBr", "1.臨櫃申請：辦理窗口有新北市各區公所、地區社會福利中心及新北市政府聯合服務中心。2.郵寄申請：寄件地址為新北市政府社會局身心障礙福利科(新北市板橋區中山路一段161號1樓)"],
      ["prep", "ntBr", "一、申請表。二、身分證影本。"],
      ["phones", "ntBr", "諮詢電話(02)29603456分機3619"],
      ["who", "ntBr", "承辦單位:新北市政府社會局身心障礙福利科"],
      ["later", "ntBr", "交付方式：臨櫃或郵寄領取處理期限：7天備 註：處理期限：臨櫃辦理:隨到隨辦。郵寄辦理:7天。"],
      ["more", "ntBr", "系統代為查調，申請人免自行檢附之文件：※戶籍謄本。※身心障礙者證明。"],
      ["more", "ntBr", "凡實際居住本市患有智障、自閉症、失智症等心智障礙者或有走失之虞者"],
    ],
    fingerprint: [
      ["what more", "ntFp", "為有可能迷路走失的長者提供免費的指紋建檔辨識服務，之後如果走失，就可以藉由指紋檔案辨識身份、住址，快速聯繫家屬尋回。"],
      ["first step1 where", "ntFp", "１．直接到警察局鑑識中心或各分局偵查隊現場申請辦理。"],
      ["step1 phones who", "ntFp", "聯絡電話：新北市政府警察局刑事鑑識中心 -電話 02-80725454 分機4246"],
      ["prep", "ntFp", "1.本人及申請人身分證2.本人戶口名簿或殘障手冊"],
      ["later", "ntFp", "直接到警察局鑑識中心或各分局偵查隊現場申請辦理。"],
      ["more", "ntFp", "申請資格: 設籍新北市，50歲以上身心障礙、或有可能走失的長者。"],
      ["more", "ntFp", "２．向社服團體、社團報名，累計10人以上，由警察局派員前往辦理捺印。３．老人照護機構，如八里療養院等，如果有10人以上同意建檔，只要先與本中心聯絡安排個統一時間及地點，本中心將派員前往該地點協助捺印。"],
    ],
    gps: [
      ["what", "ntGps", "適合遠距評估之輔具項目:■帶輪型助步車■移位類輔具■行動電話機-具雙向即時影像傳輸功能型■個人衛星定位器"],
      ["first step1 phones who", "ntGps", "請來電預約 蘆洲中心(02)8286-7045#9(總機) 、新店中心(02)2912-1911#9(總機)或是透過APP線上申請"],
      ["step1", "ntGps", "遠距評估需先提前預約時間，主要使用通訊軟體LINE，以通話、視訊方式進行遠距評估"],
    ],
    home_medical: [
      ["what who more", "ntMed", "由醫師開立長期照護醫師意見書，提出長照醫事照護意見，並由醫師及護理師(個案管理師)進行失能個案健康及慢性病管理"],
      ["more", "ntMed", "經縣市照管中心評估，長照需要等級第 2 級至第 8 級並使用或預期使用長期照顧服務申請及給付辦法照顧組合之居家失能者。"],
      ["more", "ntMed", "特約單位名冊請點我[https://www.careyou.ntpc.gov.tw/w/agecare/unit]"],
    ],
  },
};

/** 每個縣市、每項服務的逐欄出處：fields 是這段引文支持的欄位，quote 是官方頁面原文，url 是該頁網址。 */
export const CITES: Record<CityCode, Record<string, readonly Cite[]>> = (() => {
  const out = { taipei: {}, newtaipei: {} } as Record<CityCode, Record<string, Cite[]>>;
  (["taipei", "newtaipei"] as const).forEach((c) => {
    SVCS.forEach((s) => {
      const raw = (CITES_RAW[c] || {})[s.id] || [];
      out[c][s.id] = raw.map(([f, k, q]) => {
        if (!CITE_URL[k]) throw new Error("CITE_URL 沒有 " + k);
        return { fields: f.split(" "), url: CITE_URL[k], quote: q };
      });
    });
  });
  // 2026-12-04 官方出處監測的修正：原型那一段（was）換成現在官方頁的原文（now），位置不變；找不到就報錯，不靜默略過
  for (const fx of SOURCE_FIXES)
    for (const { was, now } of fx.cites) {
      const arr = out[fx.city][fx.svc];
      const i = arr ? arr.findIndex((x) => sameCite(x, was)) : -1;
      if (i < 0) throw new Error(`SOURCE_FIXES 找不到原型的引文：${fx.city}/${fx.svc}/${was.quote}`);
      arr.splice(i, 1, ...now.map((n) => ({ ...n, fields: [...n.fields] })));
    }
  return out;
})();

/** 資料來源名稱與查核日（結果頁「資料來源」用）。 */
export const SRC_1966: SourceRef = { label: "衛福部 1966 長照服務", url: "https://1966.gov.tw/LTC/cp-6451-69935-207.html", checked: "2026-11-07" };
export const TEL_BACKUP: Record<CityCode, { n: string; tel: string }> = { taipei: { n: "1999 轉 1875", tel: "1999,1875" }, newtaipei: { n: "1966", tel: "1966" } };

export function getService(id: string): Service | undefined {
  return SERVICES.find((s) => s.id === id);
}

/** 全部服務；給縣市時，拿掉原型在該縣市「不放」的服務（NOT_LISTED）。 */
export function listServices(city?: CityCode): Service[] {
  return SERVICES.filter((s) => !city || !NOT_LISTED[city].includes(s.id));
}
