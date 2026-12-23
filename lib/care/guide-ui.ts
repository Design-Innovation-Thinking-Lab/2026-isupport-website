// 說明卡的呈現設定（研究者 2026-11-15 選 B 版：每區先放推薦卡直接展開，其他卡收進「其他選擇」）。
// 跟內容分開放：改推薦順序或收合時那一句，不必動 guide-*.ts 裡查證過的內容。
// 收合短句與外籍看護頁目錄的重點句也是畫面文字，一樣要附官方逐字原文；guides.test.ts 跟其他句子一起核對。
import type { CityChoice } from "./region";
import type { GuideItem, GuideLine, GuideSection } from "./guides";

/** 一區的推薦卡：一張寫 id，同時直接展開多張就依序列出。 */
type RecIds = string | readonly string[];

/** 三個縣市都推薦同一組卡。 */
const allCities = (ids: RecIds): Partial<Record<CityChoice, RecIds>> => ({ taipei: ids, newtaipei: ids, other: ids });

/**
 * 每頁每區的推薦卡（頁的鍵與 GuideSections 的 idPrefix 相同）。
 * 依縣市指定；沒指定的區塊或縣市，用這個縣市看得到的第一張卡。可以指定多張，依序直接展開。
 * 研究者 11/15：先照原型暫定的，之後在原型上改。
 * 11/18 追溯表：心理支持頁第一區關懷專線與 1925 一起展開（第 24 項）；新北「找心理師面對面談」改推薦社區心理衛生中心（第 27 項）。
 * 外籍看護頁照原型：「誰可以申請」「怎麼申請」「要付哪些費用」各直接展開兩張卡（追溯表外籍看護段第 2、3、4 項）。
 */
export const GUIDE_REC: Record<string, Record<string, Partial<Record<CityChoice, RecIds>>>> = {
  support: {
    call: allCities(["caregiver-line", "line-1925"]),
    counsel: { taipei: "tp-counsel", newtaipei: "nt-center", other: "youth" },
    group: { taipei: "jz-taipei", newtaipei: "jz-newtaipei", other: "jz-national" },
  },
  foreign: {
    who: allCities(["who-dementia", "who-doc"]),
    how: allCities(["how-order", "how-where"]),
    fee: allCities(["fee-salary", "fee-amount"]),
  },
};

/** 設定裡某頁某區某縣市的推薦卡 id（沒設定就是空陣列）。 */
export function recIds(page: string, sectionId: string, city: CityChoice): string[] {
  const v = GUIDE_REC[page]?.[sectionId]?.[city];
  return v === undefined ? [] : typeof v === "string" ? [v] : [...v];
}

/**
 * 某一區要直接展開哪幾張卡；items 是這個縣市看得到的卡（已依縣市篩過）。
 * 設定的卡在這個縣市都看不到（或縣市還沒讀到）時，用第一張卡。
 */
export function recItems(page: string, section: GuideSection, city: CityChoice | null, items: GuideItem[]): GuideItem[] {
  const ids = city ? recIds(page, section.id, city) : [];
  const picked = ids.map((id) => items.find((i) => i.id === id)).filter((i): i is GuideItem => !!i);
  return picked.length > 0 ? picked : items.slice(0, 1);
}

/** 某一區的第一張推薦卡（沒有卡時是 undefined）。 */
export function recItem(page: string, section: GuideSection, city: CityChoice | null, items: GuideItem[]): GuideItem | undefined {
  return recItems(page, section, city, items)[0];
}

const U = {
  domh1925: "https://dep.mohw.gov.tw/DOMHAOH/cp-4906-54077-107.html",
  banqiao:
    "https://banqiao.health.ntpc.gov.tw/article/%E6%9D%BF%E6%A9%8B%E5%8D%80%E5%B1%85%E6%B0%91%E5%85%8D%E8%B2%BB%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
  xinzhuang: "https://xinzhuang.health.ntpc.gov.tw/article/%E5%BF%83%E7%90%86%E8%AB%AE%E5%95%86%E6%9C%8D%E5%8B%99",
  youthSite: "https://sps.mohw.gov.tw/mhs/",
  youthNews: "https://www.mohw.gov.tw/cp-16-85046-1.html",
  acpNhi: "https://www.mohw.gov.tw/cp-16-82352-1.html",
  tpAcpList:
    "https://www-ws.gov.taipei/Download.ashx?u=LzAwMS9VcGxvYWQvNjg0L3JlbGZpbGUvNDczMzAvNzk2ODYyNS9lZjRlNjg1Zi0xMDNjLTQ3N2MtYjBhMC0wZTNmNTliNDZmYTUucGRm&n=MTE1MDnoh7rljJfluILpoJDnq4vphqvnmYLnhaforbfoq67llYbphqvnmYLmqZ%2fmp4vkuIDopr3ooagucGRm&icon=.pdf",
  ntch: "https://www.ntch.ntpc.gov.tw/home.jsp?id=b5d40f028a54ef93",
  handbook: "https://fw.wda.gov.tw/wda-employer/home/download-file/2c95efb39baeded2019bb13d0fa50d53.pdf",
  wdaFaq: "https://fw.wda.gov.tw/wda-employer/home/download-file/2c95efb39895cb87019896c31bd10227.pdf",
  mohwExempt: "https://www.mohw.gov.tw/dl-85960-9760cb6f-2213-4d6d-95e9-6a5bd8df2747.html",
  feeStandard: "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39839190201983a74112f053f?locale=zh",
  feeFaq: "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39839190201983a747b44054a?locale=zh",
  absconded: "https://fw.wda.gov.tw/wda-employer/home/extra-come-to-tw/index/subCategory/2c95efb39aa3141d019aa3de91960101?locale=zh",
  ntGuardFee:
    "https://www.sw.ntpc.gov.tw/uploaddowndoc?dis=download&file=download%2F202504171046090.pdf&filedisplay=%E6%96%B0%E5%8C%97%E5%B8%82%E6%94%BF%E5%BA%9C%E7%A4%BE%E6%9C%83%E5%B1%80%E8%BE%A6%E7%90%86%E8%BA%AB%E5%BF%83%E9%9A%9C%E7%A4%99%E8%80%85%E7%9B%A3%E8%AD%B7%28%E8%BC%94%E5%8A%A9%29%E5%AE%A3%E5%91%8A%E8%81%B2%E8%AB%8B%E8%B2%BB%E5%8F%8A%E9%86%AB%E9%99%A2%E9%91%91%E5%AE%9A%E8%B2%BB%E8%A3%9C%E5%8A%A9%E5%AF%A6%E6%96%BD%E8%A8%88%E7%95%AB.pdf&flag=doc",
};

/**
 * 卡片收在「其他選擇」裡時顯示的一句（鍵是卡的 id）。沒列的卡用它的第一句。
 * 原文都取自同一張卡已經引用的段落。
 */
export const GUIDE_SHORT: Record<string, GuideLine> = {
  "line-1925": {
    text: "有心理壓力或情緒困擾時可以打，24 小時、免付費。",
    cite: [{ url: U.domh1925, q: "您倘有心理壓力或情緒困擾， 可撥打本部1925安心專線（依舊愛我），提供24小時免付費心理諮詢服務。" }],
  },
  youth: {
    text: "15-45 歲每人 3 次免費心理諮商，到 115 年 12 月 31 日。",
    cite: [
      { url: U.youthSite, q: "本方案自115年1月1日至115年12月31日，補助15-45歲朋友，每人3次心理諮商費用（限個別諮商）" },
      { url: U.youthNews, q: "每人3次免費心理諮商" },
    ],
  },
  "nt-banqiao": {
    text: "住在板橋區的人可以電話預約，每人每年最多 3 次。",
    cite: [
      { url: U.banqiao, q: "一、服務對象：居住於板橋區，有心理諮商需求，且簡式健康量表評估達10分以上" },
      { url: U.banqiao, q: "二、服務方式：電話預約（2258-6606 總機9），個別諮商每次50分鐘，每人每年至多3次" },
    ],
  },
  "nt-xinzhuang": {
    text: "每次 50 分鐘，每人每年最多 3 次，要預約。",
    cite: [{ url: U.xinzhuang, q: "二、本所服務方式：個別諮商每次50分鐘，每人每年至多3次(預約制)" }],
  },
  "acp-nhi": {
    text: "輕度失智每人一生一次，由健保給付。",
    cite: [
      { url: U.acpNhi, q: "輕度失智症(臨床失智評估量表0.5至1分)" },
      { url: U.acpNhi, q: "提供每人終生一次「預立醫療照護諮商費」，完成預立醫療決定簽署者，由健保支付3,000點。" },
    ],
  },
  "acp-taipei": {
    text: "CDR 0.5 分以上的人，本人和一位主要照顧者全額免費。",
    cite: [{ url: U.tpAcpList, q: "「臨床失智症評估量表(CDR) 0.5分以 上」、急性後期整合照護計畫服務對象、長照 服務之日間照顧服務對象、罕見疾病患者等對 象之本人及一位主要照顧者。" }],
  },
  "acp-newtaipei": {
    text: "至少三週前預約；第一人 3500 元。",
    cite: [
      { url: U.ntch, q: "不開放當天門診掛號，僅限預約至少三周前之諮商門診。" },
      { url: U.ntch, q: "本諮商門診-第一人:自費 3500元，第 2 人(含)以上同行：800 元/60 分鐘/人，至多6人。" },
    ],
  },
  "guard-fee-newtaipei": {
    text: "低收入或中低收入的身心障礙者，每案最高補助 2 萬 5,000 元。",
    cite: [
      { url: U.ntGuardFee, q: "三、補助對象：設籍新北市，18 歲以上，領有身心障礙證明並具備下列各款規定之一 者： （一） 具低收入戶或中低收入戶資格。" },
      { url: U.ntGuardFee, q: "補助法院聲請費(規費)及法院指定醫院鑑定費，每案最高以新臺幣 2 萬5,000 元整為上限。" },
    ],
  },
  // 外籍看護頁「其他常見問題」新增的卡：收合時那一句照原型（care-ux/index.html），出處是〈家事移工雇主協助手冊〉
  "faq-change": {
    text: "先通知仲介，或請直聘中心協助溝通與翻譯；真的不適任，再和看護協商合意終止契約。",
    cite: [
      { url: U.handbook, q: "建議您可以先通知仲介或請直聘中心" },
      { url: U.handbook, q: "協助溝通及翻譯、或是參考政府提供的訓練資源。倘若移工眞的不適任,再參考下列步驟與移工協商合意終止契約。" },
    ],
  },
  "faq-train": {
    text: "可以用免費的線上補充訓練或地方政府訓練課程，家人也可以示範並確認看護的照顧是否正確。",
    cite: [{ url: U.handbook, q: "若看護工對照顧技巧不熟悉,可運用免費的線上補充訓練資源或地方政府訓練課程,您也可提供示範,並確認看護工的日常照顧是否正確。" }],
  },
  "faq-explain": {
    text: "選工前列出你重視的條件，例如中英文溝通狀況、會不會騎腳踏車、家裡有狗會不會怕。",
    cite: [{ url: U.handbook, q: "列出其他您重視的條件:如中/英文溝通狀況?是否會騎腳踏車?家裡有狗會不會怕?選工前" }],
  },
  "faq-work": {
    text: "看護協助被看護者的日常生活照顧；每天至少要有 8 小時休息時間，每週至少 1 天例假日。",
    cite: [
      { url: U.handbook, q: "協助被看護者的日常生活照顧" },
      { url: U.handbook, q: "移工每天需有至少8小時休息時間" },
      { url: U.handbook, q: "移工每週需有至少1天例假日" },
    ],
  },
};

/**
 * 外籍看護頁目錄（研究者 11/16 選定的 D 版）每一步的重點句：用 *…* 標出要加粗放大的數字。
 * 每句附官方原文，guides.test.ts 跟說明卡一起核對（數字要出現在原文裡）。
 * 「怎麼申請」原本寫「共 3 步」，「3」是網站自己數的，官方原文沒有，所以只留三個步驟名稱。
 */
export const TOC_KEYS: Record<string, Record<string, GuideLine>> = {
  foreign: {
    who: {
      text: "CDR *1* 分以上，或年滿 *80* 歲",
      cite: [
        { url: U.mohwExempt, q: "並應載明為CDR1分以上" },
        { url: U.wdaFaq, q: "新增被看護者年齡滿80歲以上，或70歲至79歲患有癌症2期以上者，得免經醫療機構之專業評估，聘僱外國人從事家庭看護工作。" },
      ],
    },
    how: {
      text: "國內推介 → 招募許可 → 聘僱許可",
      cite: [
        { url: U.wdaFaq, q: "依法應先完成照管中心國內推介或台灣就業通國內求才程序" },
        { url: U.wdaFaq, q: "仍無法滿足需求後，即可依照管中心傳遞單或持公立就服機構開立之求才證明，向勞動部申請外國人招募許可" },
        { url: U.wdaFaq, q: "另雇主應於外國人入境後15日內向勞動部申請外國人聘僱許可，始完成聘僱外國人作業" },
      ],
    },
    wait: {
      text: "國內推介：重症 *1* 日、一般 *7* 日",
      cite: [{ url: U.wdaFaq, q: "重症案件原則1日完成本國照顧服務員推介及介紹長照資源，一般案件則為7日。" }],
    },
    fee: {
      text: "就業安定費每月 *2,000* 元（審核達 10 點以上）",
      cite: [{ url: U.feeStandard, q: "(1)達10點以上：每人每月2,000元，聘僱未滿1個月者，每日67元。" }],
    },
    bridge: {
      text: "先申請長照，等外籍看護時就能用",
      cite: [
        {
          url: U.wdaFaq,
          q: "被看護者有醫療或長照照顧服務證明時，其向所在地照管中心書面受理申請時，照管中心可同時提供長照服務資源的介紹及相關服務補助，協助雇主渡過照護空窗期",
        },
      ],
    },
    faq: {
      text: "看護行蹤不明、家人過世或想更換看護",
      cite: [
        { url: U.absconded, q: "雇主應於連續曠職3日失去聯繫之次日起3日內" },
        { url: U.feeFaq, q: "由於被看護者死亡，雇主與外國人聘僱關係並非當然終止" },
        { url: U.handbook, q: "若您要更換移工,需要先和目前聘僱的移工合意終止契約" },
      ],
    },
  },
};

/** 收合時那一句：有設定用設定的，沒有就用第一句。 */
export function shortLine(item: GuideItem): GuideLine {
  return GUIDE_SHORT[item.id] ?? item.lines[0];
}
