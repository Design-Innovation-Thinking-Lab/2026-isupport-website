// 照顧者的心理支持（/resources/goal/support）。
// 原文出處表：docs/pages/care-entry/sources_support_planning.md 第 1～5 題（2026-11-15 擷取）。
// 每句畫面文字都附官方逐字原文，guides.test.ts 核對原文在快照裡、數字在原文裡。
import type { GuideSection } from "./guides";

const U = {
  hotlines: "https://www.mohw.gov.tw/fp-23-135-1.html",
  cgLineNews: "https://www.mohw.gov.tw/cp-6649-79309-1.html",
  fiveRules: "https://1966.gov.tw/LTC/cp-6455-75309-207.html",
  jzDist: "https://1966.gov.tw/LTC/cp-6455-86147-207.html",
  n1925News: "https://www.mohw.gov.tw/cp-16-48244-1.html",
  n1925Intro: "https://www.mohw.gov.tw/cp-16-19209-1.html",
  domh1925: "https://dep.mohw.gov.tw/DOMHAOH/cp-4906-54077-107.html",
  tpCounsel: "https://mental-health.gov.taipei/cp.aspx?n=F99C2A7517953986",
  counselList: "https://dep.mohw.gov.tw/DOMHAOH/np-4558-107.html",
  banqiao:
    "https://banqiao.health.ntpc.gov.tw/article/%E6%9D%BF%E6%A9%8B%E5%8D%80%E5%B1%85%E6%B0%91%E5%85%8D%E8%B2%BB%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
  xinzhuang: "https://xinzhuang.health.ntpc.gov.tw/article/%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
  youthSite: "https://sps.mohw.gov.tw/mhs/",
  youthNews: "https://www.mohw.gov.tw/cp-16-85046-1.html",
  tpJzContact: "https://dosw.gov.taipei/cp.aspx?n=C841CF887DAFD17F",
  tpJzApply: "https://dosw.gov.taipei/cp.aspx?n=70898293C7B4ABE5",
  ntFamily: "https://www.careyou.ntpc.gov.tw/w/agecare/Family",
  ntRoster:
    "https://www.careyou.ntpc.gov.tw/WebUPD/agecare/Family/115%E5%B9%B4%E5%BA%A6%E5%AE%B6%E7%85%A7%E6%93%9A%E9%BB%9E%E6%9C%8D%E5%8B%99%E5%96%AE%E4%BD%8D%E5%90%8D%E5%86%8A%28115%E5%B9%B48%E6%9C%88%E6%9B%B4%E6%96%B0%29.pdf",
  tpDmIndex: "https://dementia.gov.taipei/Content_List.aspx?n=A7DEE678596F57AE",
  ntWedid: "https://wedid.ntpc.gov.tw/Governance/Detail/AXzxvdJZLRBy",
};

/** 新北市家照據點：115 年 8 月名冊，依服務區域。電話與分機逐字出自名冊。 */
const NT_ROSTER: Array<{ area: string; n: string; tel: string }> = [
  { area: "板橋區", n: "(02)2951-0089 分機 24", tel: "0229510089,24" },
  { area: "三峽區、土城區、鶯歌區", n: "(02)8674-1337 分機 102", tel: "0286741337,102" },
  { area: "林口區、新莊區、五股區、泰山區", n: "(02)2991-1035 分機 107", tel: "0229911035,107" },
  { area: "中和區、永和區", n: "(02)8668-5622 分機 31", tel: "0286685622,31" },
  { area: "汐止區、深坑區、烏來區、石碇區、坪林區", n: "(02)8642-2321 分機 21", tel: "0286422321,21" },
  { area: "新店區、平溪區、瑞芳區、雙溪區、貢寮區", n: "(02)8911-7897 分機 20", tel: "0289117897,20" },
  { area: "淡水區、八里區、三芝區、石門區、金山區、萬里區", n: "(02)2805-8790", tel: "0228058790" },
  { area: "樹林區", n: "(02)2681-9997", tel: "0226819997" },
  { area: "三重區、蘆洲區", n: "(02)8285-8300", tel: "0282858300" },
];

/** 臺北市家庭照顧者支持共融據點：社會局名單（資料更新 115-09-10），依服務區域；只列長照家屬的據點。 */
const TP_JZ: Array<{ area: string; n: string; tel: string; q: string }> = [
  { area: "北投區、士林區", n: "02-2838-1571 轉分機 214", tel: "0228381571,214", q: "電話: 02-2838-1571轉分機214" },
  { area: "萬華區、大同區", n: "02-23085739", tel: "0223085739", q: "電話: 02-23085739" },
  { area: "中山區、松山區、南港區", n: "02-77031972", tel: "0277031972", q: "電話: 02-77031972" },
  { area: "中正區、內湖區", n: "02-23114678", tel: "0223114678", q: "電話: 02-23114678" },
  { area: "文山區", n: "(02) 22342199", tel: "0222342199", q: "電話:(02) 22342199" },
  { area: "信義區", n: "02-25780285 分機 36", tel: "0225780285,36", q: "電話: 02-25780285分機36" },
  { area: "大安區", n: "02-23676646 分機 8536", tel: "0223676646,8536", q: "電話: 02-23676646分機8536" },
];

export const SUPPORT_SECTIONS: readonly GuideSection[] = [
  {
    id: "call",
    title: "想找人說說話：打電話",
    items: [
      {
        id: "caregiver-line",
        scope: "all",
        title: "家庭照顧者關懷專線",
        lines: [
          {
            text: "專為家庭照顧者設的專線，聽你說照顧上的大小事，免費。",
            cite: [
              { url: U.fiveRules, q: "專為家庭照顧者設置的「家庭照顧者關懷專線0800–507272」(台語：有您真好真好)，提供線上會談服務與協助，聆聽您照顧上的大小事。" },
              { url: U.cgLineNews, q: "免費提供家庭照顧者諮詢與會談服務。" },
            ],
          },
          {
            text: "接線的社工會依你的需要，轉介到附近的家庭照顧者支持據點。",
            cite: [{ url: U.jzDist, q: "接線社工會依民眾實際來電需求，協助轉介至各縣市的家照（含共融）據點" }],
          },
          {
            text: "服務時間：週一至週五，上午 9 點至下午 6 點。",
            cite: [{ url: U.hotlines, q: "家庭照顧者關懷專線 0800-507-272 服務時間：週一至週五，上午9點至下午6點" }],
          },
        ],
        phones: [{ n: "0800-507-272", tel: "0800507272", cite: { url: U.hotlines, q: "家庭照顧者關懷專線 0800-507-272" } }],
      },
      {
        id: "line-1925",
        scope: "all",
        title: "安心專線 1925",
        lines: [
          {
            text: "有心理壓力或情緒困擾時可以打，24 小時、全年無休、免付費。",
            cite: [
              { url: U.domh1925, q: "您倘有心理壓力或情緒困擾， 可撥打本部1925安心專線（依舊愛我），提供24小時免付費心理諮詢服務。" },
              { url: U.n1925News, q: "民眾只要以市話或手機撥打「1925」，安心專線將持續提供全年無休、24小時免付費之心理諮詢服務。" },
            ],
          },
        ],
        phones: [{ n: "1925", tel: "1925", cite: { url: U.hotlines, q: "安心專線 1925 服務時間：週一至週日，24小時服務專線" } }],
      },
      {
        id: "dementia-line",
        scope: "all",
        title: "失智症關懷專線",
        lines: [
          {
            text: "服務時間：週一至週五，上午 9 點至下午 9 點。",
            cite: [{ url: U.hotlines, q: "失智症關懷專線 0800-474-580 服務時間：週一至週五，上午9點至下午9點" }],
          },
        ],
        phones: [{ n: "0800-474-580", tel: "0800474580", cite: { url: U.hotlines, q: "失智症關懷專線 0800-474-580" } }],
      },
    ],
  },
  {
    id: "counsel",
    title: "找心理師面對面談",
    items: [
      {
        id: "tp-counsel",
        scope: "taipei",
        title: "臺北市社區心理諮商門診",
        lines: [
          {
            text: "容易緊張焦慮、失眠等困擾，都可以找心理師談。",
            cite: [{ url: U.tpCounsel, q: "容易緊張焦慮、失眠等困擾，還是周遭親友心情憂鬱有想不開的念頭，都歡迎您來尋求心理師的協助。" }],
          },
          {
            text: "地點在臺北市立聯合醫院各區門診部，要先打電話預約，每次 30 分鐘。",
            cite: [
              { url: U.tpCounsel, q: "服務地點：台北市立聯合醫院各區附設門診部" },
              { url: U.tpCounsel, q: "請於各門診部服務時間，事先以電話預約" },
              { url: U.tpCounsel, q: "社區心理諮商門診時間為30分鐘" },
            ],
          },
          {
            text: "一般民眾共付 250 元（掛號費 50 元加諮商費 200 元）；低收入戶、持重大傷病卡或身心障礙手冊的人只付掛號費 50 元。",
            cite: [
              { url: U.tpCounsel, q: "一般民眾：掛號費50元+自費諮商費200元（註），合計250元。" },
              { url: U.tpCounsel, q: "優惠民眾：掛號費50元，免自費諮商費，合計50元。" },
              { url: U.tpCounsel, q: "或持有低收入戶、各科別重大傷病卡、身心障礙手冊之民眾" },
            ],
          },
        ],
        phones: [{ n: "(02) 3393-7885", tel: "0233937885", note: "臺北市社區心理衛生中心諮詢專線", cite: { url: U.tpCounsel, q: "諮詢專線：(02) 3393-7885" } }],
      },
      {
        id: "nt-center",
        scope: "newtaipei",
        title: "新北市社區心理衛生中心",
        lines: [
          {
            text: "各縣市衛生局的社區心理衛生中心，可以提供或轉介心理諮詢服務。",
            cite: [{ url: U.n1925Intro, q: "目前各縣市政府衛生局社區心理衛生中心都可以提供或轉介心理諮詢的服務" }],
          },
        ],
        phones: [{ n: "02-2257-2623", tel: "0222572623", cite: { url: U.counselList, q: "02-2257-2623" } }],
      },
      {
        id: "nt-banqiao",
        scope: "newtaipei",
        title: "板橋區衛生所：免費心理諮商",
        lines: [
          {
            text: "住在板橋區、簡式健康量表評估達 10 分以上的人可以電話預約；每次 50 分鐘，每人每年最多 3 次。",
            cite: [
              { url: U.banqiao, q: "一、服務對象：居住於板橋區，有心理諮商需求，且簡式健康量表評估達10分以上" },
              { url: U.banqiao, q: "二、服務方式：電話預約（2258-6606 總機9），個別諮商每次50分鐘，每人每年至多3次" },
            ],
          },
        ],
        phones: [{ n: "2258-6606 總機 9", tel: "0222586606,9", cite: { url: U.banqiao, q: "電話預約（2258-6606 總機9）" } }],
      },
      {
        id: "nt-xinzhuang",
        scope: "newtaipei",
        title: "新莊區衛生所：心理諮商",
        lines: [
          {
            text: "簡式健康量表評估達 10 分以上的人可以預約；每次 50 分鐘，每人每年最多 3 次。",
            cite: [
              { url: U.xinzhuang, q: "一、本所服務對象：有心理諮商需求，且簡式健康量表評估達10分以上" },
              { url: U.xinzhuang, q: "二、本所服務方式：個別諮商每次50分鐘，每人每年至多3次(預約制)" },
            ],
          },
        ],
        phones: [{ n: "2996-7123 轉分機 314", tel: "0229967123,314", cite: { url: U.xinzhuang, q: "三、預約專線：2996-7123 轉分機314 護理師" } }],
      },
      {
        id: "youth",
        scope: "all",
        title: "15-45 歲：3 次免費心理諮商",
        lines: [
          {
            text: "15-45 歲的人，每人可以有 3 次免費的個別心理諮商；方案到 115 年 12 月 31 日。",
            cite: [
              { url: U.youthSite, q: "本方案自115年1月1日至115年12月31日，補助15-45歲朋友，每人3次心理諮商費用（限個別諮商）" },
              { url: U.youthNews, q: "每人3次免費心理諮商" },
            ],
          },
          {
            text: "到方案網站查還有名額的合作機構，直接打去預約；帶身分證明文件，不限戶籍。",
            cite: [
              { url: U.youthNews, q: "查詢尚有名額之合作機構名單。" },
              { url: U.youthNews, q: "逕洽合作機構預約本方案諮商服務。" },
              { url: U.youthSite, q: "只要攜帶身分證明文件，皆可使用本方案。" },
              { url: U.youthSite, q: "本方案無戶籍或居住地縣市之限制。" },
            ],
          },
          {
            // 2026-11-21 反向數字檢查：原改寫句漏了「3次」，整句換成原文
            text: "本方案補助3次心理諮商費，不含掛號費等其他行政規費，建議民眾於預約時，先向機構確認須另支付之其他項目費用及金額。",
            cite: [{ url: U.youthSite, q: "本方案補助3次心理諮商費，不含掛號費等其他行政規費，建議民眾於預約時，先向機構確認須另支付之其他項目費用及金額。" }],
          },
        ],
        links: [{ label: "查合作機構", url: U.youthSite }],
      },
    ],
  },
  {
    id: "group",
    // 介面不用課程、上課、教材、學習（研究者 11/16）；用字對齊頁首「照顧技巧訓練與支持團體」
    title: "參加照顧技巧訓練與支持團體",
    items: [
      {
        id: "jz-national",
        scope: "all",
        title: "家庭照顧者支持服務據點",
        lines: [
          {
            text: "各縣市都有據點，提供照顧安排諮詢、到宅照顧技巧指導、心理協談轉介、照顧課程、支持團體。",
            cite: [{ url: U.jzDist, q: "由在地據點提供個案服務、照顧安排諮詢、到宅照顧技巧指導、轉介個別心理輔導、諮商服務、照顧知識課程、支持團體、志工關懷等服務。" }],
          },
          {
            text: "不知道附近的據點在哪，打家庭照顧者關懷專線，社工會幫你轉介。",
            cite: [{ url: U.jzDist, q: "接線社工會依民眾實際來電需求，協助轉介至各縣市的家照（含共融）據點" }],
          },
        ],
      },
      {
        id: "jz-taipei",
        scope: "taipei",
        title: "臺北市家庭照顧者支持共融據點",
        lines: [
          {
            text: "長照服務對象的家庭照顧者可以使用。",
            cite: [{ url: U.tpJzContact, q: "符合長照3.0受服務對象之家庭照顧者" }],
          },
          {
            text: "有照顧技巧課程、支持團體、紓壓活動，也可以連結心理師一對一協談。",
            cite: [{ url: U.tpJzApply, q: "1.照顧者支持與訓練及研習課程 2.照顧技巧訓練課程 3.休閒舒壓活動 4.支持性團體 5.專業支持服務(含連結1對1的專業人員進行心理協談、照顧技巧等專業服務)" }],
          },
          {
            text: "你參加活動或課程時，據點可以臨時照顧家人。",
            cite: [{ url: U.tpJzApply, q: "(四)臨時性照顧服務（僅照顧者參與活動或課程時有提供臨時性照顧服務）" }],
          },
        ],
        phones: TP_JZ.map((p) => ({ n: p.n, tel: p.tel, note: p.area, cite: { url: U.tpJzContact, q: p.q } })),
      },
      {
        id: "jz-newtaipei",
        scope: "newtaipei",
        title: "新北市家庭照顧者支持共融服務",
        lines: [
          {
            text: "住在新北市的家庭照顧者都可以使用。",
            cite: [{ url: U.ntFamily, q: "實際居住本市之家庭照顧者。" }],
          },
          {
            text: "有照顧技巧與紓壓課程、到宅照顧技巧指導、志工電話關懷；社工評估後可以媒合心理師協談。",
            cite: [
              { url: U.ntFamily, q: "照顧者支持課程：由專業講師講授「照顧技巧/社福資源」、「心靈紓壓」等支持課程" },
              { url: U.ntFamily, q: "到宅照顧技巧指導：由完訓的照顧實務指導員到家中提供身體照顧、生活照顧等技術指導與諮詢。" },
              { url: U.ntFamily, q: "志工電話關懷：安排具照顧經驗之志工透過電話問安方式" },
              { url: U.ntFamily, q: "心理協談服務：由社工先與照顧者討論，評估與聚焦照顧者需要協談議題" },
              { url: U.ntFamily, q: "再媒合心理師提供協談服務。" },
            ],
          },
          {
            text: "你參加課程或團體時，照顧服務員會陪伴、看顧家人。",
            cite: [{ url: U.ntFamily, q: "於照顧者參加課程或團體辦理期間，由兼職照顧服務員提供被照顧者安全看視及陪伴" }],
          },
        ],
        phones: NT_ROSTER.map((p) => ({ n: p.n, tel: p.tel, note: p.area, cite: { url: U.ntRoster, q: p.n } })),
      },
      {
        id: "dm-taipei",
        scope: "taipei",
        title: "失智社區服務據點的照顧者課程",
        lines: [
          {
            text: "失智社區服務據點為失智者的照顧者辦支持團體和照顧訓練課程。",
            cite: [{ url: U.tpDmIndex, q: "並針對失智者之照顧者，提供照顧者支持團體及照顧者照顧訓練課程。" }],
          },
        ],
      },
      {
        id: "dm-newtaipei",
        scope: "newtaipei",
        title: "失智據點的照顧者支持",
        lines: [
          {
            text: "家人在共照中心確診後，可以由共照中心銜接到失智據點，有照顧者支持與訓練。",
            cite: [{ url: U.ntWedid, q: "當民眾於共照中心確診為失智症時，可由共照中心銜接至失智據點進行預防延緩、認知促進及照顧者支持及訓練等服務。" }],
          },
        ],
      },
    ],
  },
];
