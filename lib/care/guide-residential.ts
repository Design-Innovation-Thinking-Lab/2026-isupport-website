// 找人照顧頁「住進照顧機構」展開區的說明卡：機構種類、收費上限或基準、補助、查名單與評鑑、空床。
// 原文來源整理在 docs/pages/care-entry/sources_diagnosis_residential.md（題 B）。
// 費用只放主管機關公告的「收費上限」或「收費基準」，不寫成實際收費；帶出年份的地方，年份都在原文裡。
// 找過但沒有官方出處的不放：全國統一月費、臺北市老人福利機構與住宿式長照機構的月費數字、新北市空床查詢。
import type { GuideCite, GuideLine, GuideSection } from "./guides";

const TP_TYPES = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=FE1C946372823B5A";
const TP_DEMENTIA_INST = "https://dementia.gov.taipei/cp.aspx?n=A7D265FAFC9FE7ED";
const TP_CARE_HOME_FAQ = "https://www.gov.taipei/News_Content.aspx?n=EEC70A4186D4C828&sms=87415A8B9CE81B16&s=600AE2BB925DAB40";
const TP_ELDERS = "https://elders.gov.taipei/News_Content.aspx?n=9C14AA08DBB34EB9&sms=21884AF41A49B03F&s=1EC6C184C82369B1";
const TP_NH_FEE = "https://laws.gov.taipei/Law/LawSearch/LawArticleContent/FL059467";
const TP_FEE_REVIEW = "https://www-ws.gov.taipei/001/Upload/358/relfile/17946/3171089/3b4ce486-79f3-451d-ac6e-f694fd501284.pdf";
const TP_NH_PAGE = "https://health.gov.taipei/News_Content.aspx?n=B283D71AA0A7D98A&sms=EDD21D8B4B037BC3&s=3B9E85AB87282057";
const TP_LIST_PDF =
  "https://www-ws.gov.taipei/Download.ashx?u=LzAwMS9VcGxvYWQvNjg0L3JlbGZpbGUvNDY4MDAvODM4NDQ2MC9hMWY0MTFjNC1hNzM4LTQ5NjQtODI5Yi1iZDU5M2U2MGEzYmMucGRm&n=MTE1LjA3LjAxIOiHuuWMl%2bW4gueri%2bahiOS9j%2bWuv%2bW8j%2bmVt%2beFp%2bapn%2bani%2bS4gOimveihqC5wZGY%3d&icon=.pdf";
const TP_WSHC = "https://www.wshc.gov.taipei/News_Content.aspx?n=2E19ACD85E2CAADD&sms=87415A8B9CE81B16&s=12A4E191894D67FC";
const TP_SUBSIDY_NOTICE = "https://health.gov.taipei/News_Content.aspx?n=37BFC96DA0FD8DC4&sms=023036305F3D58E6&s=4B16511C293C91E5";
// 2026-12-04：官方把聯絡電話與洽辦單位搬到補助頁的「洽辦資訊」分頁（原頁面現在是申請說明）
const TP_DOSW_RES_CONTACT = "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44&s=A1C88B7C5D2C8916";
const TP_BED_FAQ = "https://dosw.gov.taipei/News_Content.aspx?n=91F35523B74F69AC&sms=87415A8B9CE81B16&s=DBE00FB3EC00507A";
const TP_ORGVAC = "https://orgvacinqusys.gov.taipei/";
const NTPC_WELFARE = "https://lkk.ntpc.gov.tw/home.jsp?id=2e55600974d3b4ad";
const NTPC_LTC = "https://lkk.ntpc.gov.tw/home.jsp?id=ba26c54729af2d35";
const NTPC_RESIDENTIAL = "https://www.careyou.ntpc.gov.tw/w/agecare/Residential";
const NTPC_ROSTER = "https://www.careyou.ntpc.gov.tw/w/agecare/InstitutionalRoster";
const NTPC_ROSTER_PDF = "https://www.careyou.ntpc.gov.tw/WebUPD/agecare/InstitutionalRoster/新北市長照機構名單1150820更新_26082708312636231.pdf";
const NTPC_NH_FEE_PDF =
  "https://www.health.ntpc.gov.tw/archive/file/%E6%96%B0%E5%8C%97%E5%B8%82%E4%B8%80%E8%88%AC%E8%AD%B7%E7%90%86%E4%B9%8B%E5%AE%B6%E6%94%B6%E8%B2%BB%E5%9F%BA%E6%BA%96(1).pdf";
const GOV_TW_RES = "https://www.gov.tw/News_Content_26_556149";
const N1966_SUBSIDY = "https://1966.gov.tw/LTC/cp-6457-69925-207.html";
const MOHW_SUBSIDY_QA = "https://www.mohw.gov.tw/dl-102600-e2676cd5-c570-41fd-8f29-0e1921ca8efe.html";
const N1966_CENTERS = "https://1966.gov.tw/LTC/cp-6443-71027-207.html";
const N1966_ACCREDITATION = "https://1966.gov.tw/LTC/cp-6457-69929-207.html";
const N1966_DX = "https://1966.gov.tw/LTC/cp-6456-69825-207.html";
/** 衛福部心理健康司「精神護理之家資源」：頁面附 115 年 6 月底全國名單（追溯表第 9 項） */
const DOMH_PSY_NURSING = "https://dep.mohw.gov.tw/domhaoh/cp-403-61855-107.html";
const LAW_LTC_ACT = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0070040";

const c = (url: string, ...qs: string[]): GuideCite[] => qs.map((q) => ({ url, q }));

/**
 * 住宿式機構補助的兩句：找人照顧頁 res-subsidy 卡（正本）與錢與補助頁「住宿式機構補助」卡（追溯表第 14 項）共用同一個物件，
 * 文字與出處只寫在這裡一次，兩頁不會分歧。
 */
export const SUBSIDY_AFTER_MOVE_IN: GuideLine = {
  text: "住民實際入住住宿式機構後，才能申請；尚未入住者不具申請資格。",
  cite: c(
    MOHW_SUBSIDY_QA,
    "住宿式服務機構使用者補助係以實際入住住宿式機構之住民為補助對象，尚未入住者不具申請資格，應於實際入住後始得提出申請。",
  ),
};
export const SUBSIDY_AMOUNT_115: GuideLine = {
  text: "115 年起，每人每月最高 1 萬 5,000 元、每年最高 18 萬元。",
  cite: c(
    N1966_SUBSIDY,
    "配合長照3.0政策，自115年起再將補助調增為每人每月最高1萬5,000元、每年最高18萬元，並改採按月認列及分2期撥付方式",
  ),
};

export const RESIDENTIAL_GUIDE: readonly GuideSection[] = [
  {
    id: "types",
    title: "機構有哪幾種、各收什麼人",
    items: [
      {
        id: "res-tp-types",
        scope: "taipei",
        title: "臺北市：機構有哪幾種、各收什麼人",
        lines: [
          {
            text: "長期照顧機構（即一般所稱安養中心、養老院、養護所）分為三種類。",
            cite: c(TP_TYPES, "長期照顧機構(即一般所稱安養中心、養老院、養護所)分為下列三種類："),
          },
          {
            text: "長期照護型：收罹患長期慢性病，且需要醫護服務的老人。",
            cite: c(TP_TYPES, "長期照護型：以罹患長期慢性病，且需要醫護服務之老人為照顧對象"),
          },
          {
            text: "養護型：收生活自理能力缺損需他人照顧，或需鼻胃管、胃造廔、導尿管護理服務的老人。",
            cite: c(TP_TYPES, "養護型：以生活自理能力缺損需他人照顧之老人或需鼻胃管、胃造廔、導尿管護理服務需求之老人為照顧對象。"),
          },
          {
            text: "失智照顧型：收經專科醫師診斷為失智症中度以上、具行動能力，且需受照顧的老人。",
            cite: c(TP_TYPES, "失智照顧型：以神經科、精神科等專科醫師診斷為失智症中度以上、具行動能力，且需受照顧之老人為照顧對象。"),
          },
          {
            text: "安養機構：收需他人照顧，或無扶養義務親屬、扶養義務親屬無扶養能力，且日常生活能自理的老人。",
            cite: c(TP_TYPES, "安養機構：以需他人照顧或無扶養義務親屬或扶養義務親屬無扶養能力，且日常生活能自理之老人為照顧對象。"),
          },
          {
            text: "依長期照顧服務法，機構住宿式服務類是以受照顧者入住的方式，提供全時照顧或夜間住宿等服務。",
            cite: c(TP_TYPES, "機構住宿式服務類：以受照顧者入住之方式，提供全時照顧或夜間住宿等之服務。"),
          },
          {
            text: "106 年 6 月 3 日實施長期照顧服務法後，一般護理之家停止增設，改由依法設置住宿式長照機構。",
            cite: c(TP_NH_PAGE, "106年6月3日實施長期照顧服務法後，一般護理之家停止增設，改由依據長期照顧服務法設置住宿式長照機構。"),
          },
        ],
      },
      {
        id: "res-tp-who",
        scope: "taipei",
        title: "臺北市老人長照機構（住宿式）：誰可以入住",
        lines: [
          {
            text: "年滿 60 歲以上的長者，可自費入住。",
            cite: c(TP_ELDERS, "年滿60歲以上長者（自費入住）"),
          },
          {
            text: "年滿 50 歲以上未滿 65 歲的身心障礙者，需領有「身心障礙者日間照顧及住宿式照顧費用補助」。",
            cite: c(TP_ELDERS, "年滿50歲以上未滿65歲之身心障礙者，需領有「身心障礙者日間照顧及住宿式照顧費用補助」"),
          },
        ],
      },
      {
        id: "res-tp-dementia",
        scope: "taipei",
        title: "臺北市：失智症的機構式照顧",
        lines: [
          {
            text: "失智症機構式照顧分三種模式：混合型（失智加失能）、專區型（失智症專區）、專責型。",
            cite: c(TP_DEMENTIA_INST, "目前失智症機構式照顧可分為三種模式：混合型（失智加失能）、專區型（失智症專區）、專責型。"),
          },
          {
            text: "專責型機構專收失智症患者。",
            cite: c(TP_CARE_HOME_FAQ, "專責型機構為專收失智症患者"),
          },
          {
            text: "專區型機構在機構內某一區域安置失智症患者，其餘安置失能者。",
            cite: c(TP_CARE_HOME_FAQ, "專區型機構為機構內某一區域安置失智症患者，其餘安置失能的患者"),
          },
          {
            text: "混合型機構將失智症患者與失能者安置在一起。",
            cite: c(TP_CARE_HOME_FAQ, "混合型機構則將失智症患者與失能者安置在一起"),
          },
          {
            text: "家中照顧人力不足、家屬健康狀況欠佳，無法提供失智家人完善的照護時，可考量 24 小時的全天候照顧機構。",
            cite: c(
              TP_DEMENTIA_INST,
              "如果加上家中照顧人力不足、家屬健康狀況欠佳，而無法提供失智症患者完善的照護時，為了讓患者及家屬都能有較佳的生活品質時，可考量24小時的全天候照顧機構。",
            ),
          },
        ],
      },
      {
        id: "res-ntpc-types",
        scope: "newtaipei",
        title: "新北市：老人福利機構與住宿式機構",
        lines: [
          {
            text: "老人福利機構的安養機構，收需他人照顧，或無扶養義務親屬、扶養義務親屬無扶養能力，且日常生活能自理的老人。",
            cite: c(NTPC_WELFARE, "(二)安養機構：以需他人照顧或無扶養義務親屬或扶養義務親屬無扶養能力，且日常生活能自理之老人為照顧對象。"),
          },
          {
            text: "老人福利機構與住宿式長照機構，都提供 24 小時機構住宿式服務。",
            cite: [...c(NTPC_WELFARE, "二、服務內容：提供長輩 24 小時機構住宿式服務"), ...c(NTPC_LTC, "二、服務內容：提供長輩 24 小時機構住宿式服務")],
          },
          {
            text: "住宿式機構服務提供全天候的居住與照護，包含生活起居照料、三餐營養、專業護理、復健復能、心理支持及社會參與活動。",
            cite: c(
              NTPC_RESIDENTIAL,
              "住宿式機構服務提供長者或失能者全天候的居住與照護，包含生活起居照料、三餐營養、專業護理、復健復能、心理支持及社會參與活動",
            ),
          },
          {
            text: "入住機構事宜，請逕洽各機構。",
            cite: [...c(NTPC_WELFARE, "三、洽辦單位：有關入住機構事宜，請逕洽各機構。"), ...c(NTPC_LTC, "三、洽辦單位：有關入住機構事宜，請逕洽各機構。")],
          },
        ],
        phones: [{ n: "02-2960-3456 老人福利機構洽辦", tel: "0229603456", cite: { url: NTPC_WELFARE, q: "連絡電話：02-2960-3456" } }],
      },
      {
        id: "res-all-types",
        scope: "all",
        title: "全國：住宿式長照機構收什麼人、什麼時候考慮",
        lines: [
          {
            text: "住宿式長照機構的服務對象：身體或心智功能部分或全部喪失，致其日常生活需他人協助者。",
            cite: c(GOV_TW_RES, "身體或心智功能部分或全部喪失，致其日常生活需他人協助者"),
          },
          {
            text: "家人失智症狀伴隨嚴重問題行為，主要照顧者壓力已不堪負荷時，可考慮住宿式長照服務或團體家屋。",
            cite: c(N1966_DX, "若親友失智症狀伴隨嚴重問題行為，主要照顧者照顧壓力已不堪負荷，可考慮使用住宿式長照服務或團體家屋。"),
          },
          // 追溯表第 9 項：新北與其他縣市也看得到；精神護理之家收不收失智，政府位階的官方頁沒有寫，只放名單連結
          {
            text: "失智照顧型機構收失智症中度以上、具行動能力的家人。",
            cite: c(GOV_TW_RES, "失智症中度以上、具行動能力之長輩"),
          },
          {
            // 查證表第 5 項引的是臺北市社會局轉述的長期照顧服務法第 9 條；這張卡全國通用，改引法規本文
            text: "團體家屋屬於社區式服務，在社區裡提供服務。",
            cite: c(LAW_LTC_ACT, "二、社區式：於社區設置一定場所及設施，提供日間照顧、家庭托顧、臨時住宿、團體家屋、小規模多機能及其他整合性等服務。"),
          },
        ],
        links: [{ label: "全國精神護理之家名單（115 年 6 月底）", url: DOMH_PSY_NURSING }],
      },
    ],
  },
  {
    id: "fee",
    title: "費用",
    items: [
      {
        id: "res-fee-tp",
        scope: "taipei",
        title: "臺北市一般護理之家：每月收費上限",
        lines: [
          {
            text: "臺北市一般護理之家收費基準，100 年 4 月 12 日訂定。",
            cite: c(TP_NH_FEE, "中華民國100年4月12日臺北市政府衛生局（100）北市衛醫護字第10030980600號函訂定發布全文4點"),
          },
          {
            text: "收費項目包括一般照護護理費、住房費、一般膳食費、診察費（每月至少一次）。",
            cite: c(TP_NH_FEE, "臺北市一般護理之家收費項目包括：", "（一）一般照護護理費。", "（二）住房費。", "（三）一般膳食費。", "（四）診察費（每月至少一次）。"),
          },
          {
            text: "特殊照護床：每月收費上限新臺幣六萬元。",
            cite: c(TP_NH_FEE, "特殊照護床：每月上限為新臺幣六萬元。"),
          },
          {
            text: "雙人房間：每月收費上限新臺幣四萬九千元。",
            cite: c(TP_NH_FEE, "雙人房間：每月上限為新臺幣四萬九千元。"),
          },
          {
            text: "三床至四床房間：每月收費上限新臺幣四萬五千元。",
            cite: c(TP_NH_FEE, "三床至四床房間：每月上限為新臺幣四萬五千元。"),
          },
          {
            text: "五床以上房間：每月收費上限新臺幣四萬二千元。",
            cite: c(TP_NH_FEE, "五床以上房間：每月上限為新臺幣四萬二千元。"),
          },
          {
            text: "收取費用不得超過上列上限。",
            cite: c(TP_NH_FEE, "收取費用不得超過上列上限。"),
          },
        ],
      },
      {
        id: "res-fee-tp-welfare",
        scope: "taipei",
        title: "臺北市老人福利機構：收費怎麼訂",
        lines: [
          {
            text: "養護費用及其他由服務對象負擔的項目，要羅列各價目，報社會局審核。",
            cite: c(TP_FEE_REVIEW, "機構養護費用及其他依機構評估營運成本，由服務對象負擔項目，應羅列各價目陳報本局審核"),
          },
          {
            text: "未經社會局同意前，不得調高住民保證金、養護（長期照護）費（包含膳食費及照顧費）等各項費用。",
            cite: c(TP_FEE_REVIEW, "未經本局同意前，不得調高住民保證金、養護（長期照護）費（包含膳食費及照顧費）等各項費用。"),
          },
        ],
      },
      {
        id: "res-fee-ntpc",
        scope: "newtaipei",
        title: "新北市一般護理之家：每月收費上限",
        lines: [
          {
            text: "一般房（5-8人）：每月收費上限 37,000 元。",
            cite: c(NTPC_NH_FEE_PDF, "一般房(5-8人)≦37,000元/月"),
          },
          {
            text: "多人房（3-4人）：每月收費上限 40,000 元。",
            cite: c(NTPC_NH_FEE_PDF, "多人房(3-4人)≦40,000元/月"),
          },
          {
            text: "雙人房：每月收費上限 44,000 元。",
            cite: c(NTPC_NH_FEE_PDF, "雙人房≦44,000元/月"),
          },
          {
            text: "頭等房：每月收費上限 54,000 元。",
            cite: c(NTPC_NH_FEE_PDF, "頭等房≦54,000元/月"),
          },
          {
            text: "各項費用不得違反收費標準表；特殊情況的收費，要報新北市政府衛生局審核。",
            cite: c(NTPC_NH_FEE_PDF, "各項費用不得違反本收費標準表，若有特殊情況之收費，應報新北市政府衛生局核定。"),
          },
        ],
      },
    ],
  },
  {
    id: "subsidy",
    title: "住宿式機構補助",
    items: [
      {
        id: "res-subsidy",
        scope: "all",
        title: "住宿式服務機構使用者補助：金額、資格、受理與撥款",
        lines: [
          SUBSIDY_AFTER_MOVE_IN,
          {
            text: "補助對象有三類：長照需要等級第 4 級以上的中、重度失能者；持有中度以上身心障礙證明者；112 年 1 月 1 日前已實際入住並持續入住的既有住民。",
            cite: c(
              MOHW_SUBSIDY_QA,
              "中、重度失能者：經地方政府照管中心評估，長照需要等級達第4級以上者。",
              "中度以上身心障礙者：持有中度以上身心障礙證明者。",
              "既有住民：112年1月1日前已實際入住機構，並持續入住至補助計算期間者。",
            ),
          },
          SUBSIDY_AMOUNT_115,
          {
            text: "一般戶：中重度失能者每人每月 15,000 元；既有住民每人每月 5,000 元。",
            cite: c(GOV_TW_RES, "一般戶", "中重度失能者：每人15,000元/月", "既有住民：每人5,000元/月"),
          },
          {
            text: "受理單位是最近一次入住機構所在地的縣市政府。",
            cite: c(MOHW_SUBSIDY_QA, "住宿式服務機構使用者補助以該補助年度內最近一次入住機構所在地之直轄市、縣（市）政府為受理機關。"),
          },
          {
            text: "申請時要附申請書及申請書所載審核所需文件。",
            cite: c(MOHW_SUBSIDY_QA, "申請住宿式服務機構使用者補助者，應檢附申請書及申請書所載審核所需文件"),
          },
          {
            text: "分 2 次審核撥付：每年 7 月及次年 1 月審查，通過後 2 週內撥款。",
            cite: c(MOHW_SUBSIDY_QA, "原則上分2次審核撥付，於每年7月及次年1月進行審查，審查通過後2週內撥款。"),
          },
        ],
      },
      {
        id: "res-subsidy-tp",
        scope: "taipei",
        title: "臺北市：115 年度補助的受理時間與送件",
        lines: [
          {
            text: "115 年度補助方案自 115 年 9 月 14 日（星期一）起受理申請，至 115 年 12 月 16 日（星期三）截止。",
            cite: c(
              TP_SUBSIDY_NOTICE,
              "115年度住宿式服務機構使用者補助方案自 115年9月14日（星期一）起受理申請，至115年12月16日(星期三)截止。",
            ),
          },
          {
            text: "本年度補助核算方式調整，改以「申請日」作為補助核算起始日。",
            cite: c(TP_SUBSIDY_NOTICE, "本年度補助核算方式已有調整，改以「申請日」作為補助核算起始日。"),
          },
          {
            text: "郵寄地址：臺北市信義區市府路一號西南區二樓長期照護科。",
            cite: c(TP_SUBSIDY_NOTICE, "郵寄地址：臺北市信義區市府路一號西南區二樓長期照護科。"),
          },
          {
            text: "也可親送至臺北市政府北區衛生局服務櫃台。",
            cite: c(TP_SUBSIDY_NOTICE, "親送至臺北市政府北區衛生局服務櫃台。"),
          },
          {
            text: "入住老人福利機構者請洽老人福利科；入住護理之家請洽衛生局長期照護科。",
            cite: c(TP_DOSW_RES_CONTACT, "入住老人福利機構者請洽老人福利科", "入住護理之家請洽衛生局長期照護科"),
          },
        ],
        phones: [
          {
            n: "1999 轉 1571",
            tel: "1999,1571",
            note: "外縣市 02-27208889",
            cite: { url: TP_DOSW_RES_CONTACT, q: "聯絡電話 1999(外縣市02-27208889)轉1571" },
          },
        ],
        links: [{ label: "查看補助公告", url: TP_SUBSIDY_NOTICE }],
      },
    ],
  },
  {
    id: "find",
    title: "去哪裡查機構名單與評鑑",
    items: [
      {
        id: "res-find-all",
        scope: "all",
        title: "全國：住宿式長照機構清冊與評鑑結果",
        lines: [
          {
            text: "衛福部長照專區有住宿式長照機構清冊（簡版名單），更新時間 115-12-02。",
            cite: c(N1966_CENTERS, "住宿式長照機構清冊-簡版名單(115年8月底).pdf", "更新時間：115-12-02"),
          },
          {
            text: "住宿式長照機構及含住宿式長照機構的綜合式長照機構，評鑑由中央政府主辦。",
            cite: c(N1966_ACCREDITATION, "住宿式長照機構及含住宿式長照機構之綜合式長照機構評鑑之主辦機關為中央主管機關"),
          },
          {
            text: "衛福部長照專區公布評鑑結果名單，例如 114 年度第三批次名單。",
            cite: c(N1966_ACCREDITATION, "114年度住宿式及含住宿式之綜合式長期照顧服務機構評鑑結果-第三批次名單"),
          },
        ],
        links: [
          { label: "查看住宿式長照機構清冊", url: N1966_CENTERS },
          { label: "查看評鑑結果名單", url: N1966_ACCREDITATION },
        ],
      },
      {
        id: "res-find-tp",
        scope: "taipei",
        title: "臺北市：機構名單、評鑑與新設立機構",
        lines: [
          {
            text: "住宿式長照機構一覽表在衛生局網站：衛生局首頁＞長照服務資源＞市民版＞臺北市立案住宿式長照機構一覽表。",
            cite: c(TP_WSHC, "衛生局首頁>長照服務資源>市民版>臺北市立案住宿式長照機構一覽表"),
          },
          {
            text: "老人福利機構一覽表在社會局網站：社會局首頁＞相關服務＞銀髮族服務＞老人機構專區＞臺北市老人福利機構一覽表。",
            cite: c(TP_WSHC, "社會局首頁>相關服務>銀髮族服務>老人機構專區>臺北市老人福利機構一覽表"),
          },
          {
            text: "臺北市立案住宿式長照機構一覽表列有開放床數與 114 年度評鑑合格的資訊。",
            cite: c(TP_LIST_PDF, "臺北市立案住宿式長照機構一覽表", "開放床數", "114年度評鑑合格"),
          },
          {
            text: "新設立的機構，自營運日起滿一年後的一年內，要接受評鑑。",
            cite: c(TP_LIST_PDF, "新設立者自營之日起滿一年後之一年內，應接受評鑑"),
          },
          {
            text: "一般護理之家一覽表頁附有 114 年評鑑結果，與 115 年度督導考核結果合格名單。",
            cite: c(TP_NH_PAGE, "臺北市立案一般護理之家一覽表(114評鑑結果)", "115年度一般護理之家督導考核結果合格名單"),
          },
        ],
        links: [{ label: "查看臺北市立案一般護理之家一覽表", url: TP_NH_PAGE }],
      },
      {
        id: "res-find-ntpc",
        scope: "newtaipei",
        title: "新北市：機構名冊、最高收費與評鑑等第",
        lines: [
          {
            text: "新北市住宿式長照機構名冊，長照機構名單 115.08.20 更新。",
            cite: c(NTPC_ROSTER, "新北市住宿式長照機構名冊", "新北市長照機構名單115.08.20更新"),
          },
          {
            text: "名冊列出各機構的單人房最高收費、管路費用與評鑑等第。",
            cite: c(NTPC_ROSTER_PDF, "單人房最高收費", "管路費用", "評鑑等第"),
          },
        ],
        links: [{ label: "查看新北市住宿式長照機構名冊", url: NTPC_ROSTER }],
      },
    ],
  },
  {
    id: "bed",
    title: "查空床",
    items: [
      {
        id: "res-bed-tp",
        scope: "taipei",
        title: "臺北市：機構空位查詢",
        lines: [
          {
            text: "機構空位查詢網站每月更新一次，詳細可用床位請洽該機構。",
            cite: c(TP_ORGVAC, "本資訊每月更新一次，詳細可用床位請洽該機構"),
          },
          {
            text: "網站內含機構名單、機構類別與聯繫資訊。",
            cite: c(TP_BED_FAQ, "內含本市機構名單、機構類別、聯繫資訊及最新空位情形"),
          },
        ],
        links: [{ label: "查詢機構空位", url: TP_ORGVAC }],
      },
    ],
  },
];
