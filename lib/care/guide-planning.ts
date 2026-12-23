// 預先安排（/resources/goal/planning）：預立醫療、安寧意願書、監護與輔助宣告、意定監護、安養信託。
// 原文出處表：docs/pages/care-entry/sources_support_planning.md 第 6～11 題（2026-11-15 擷取）。
// 取捨（總監 2026-11-15，記在代決紀錄）：市立聯合醫院頁面算官方出處；健保給付只引衛福部新聞稿，
// 不引新北市立聯合醫院「健保不給付」那句；臺北市社會局成年監護簡報檔不用；敬老卡減免兩頁數字不同（800／1000 元），兩句都不放。
import type { GuideSection } from "./guides";

const U = {
  pam: "https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=L0020189",
  acpNhi: "https://www.mohw.gov.tw/cp-16-82352-1.html",
  tpAcpList:
    "https://www-ws.gov.taipei/Download.ashx?u=LzAwMS9VcGxvYWQvNjg0L3JlbGZpbGUvNDczMzAvNzk2ODYyNS9lZjRlNjg1Zi0xMDNjLTQ3N2MtYjBhMC0wZTNmNTliNDZmYTUucGRm&n=MTE1MDnoh7rljJfluILpoJDnq4vphqvnmYLnhaforbfoq67llYbphqvnmYLmqZ%2fmp4vkuIDopr3ooagucGRm&icon=.pdf",
  tpechFaq: "https://dementiafc.tpech.gov.tw/Home/Faq/45",
  tpechFree: "https://tpech.gov.taipei/News_Content.aspx?n=0381CF277EE77AA8&sms=7DBB1078F2668764&s=F54B4D4CC44C8351",
  ntch: "https://www.ntch.ntpc.gov.tw/home.jsp?id=b5d40f028a54ef93",
  hospice: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=L0020066",
  dnrCard: "https://www.mohw.gov.tw/cp-2625-19388-1.html",
  hospiceApply: "https://www.gov.tw/News_Content_2_375676",
  guard: "https://www.judicial.gov.tw/tw/dl-51078-612c42ab4a654e00a8e1118e102a8eb8.html",
  assist: "https://www.judicial.gov.tw/tw/dl-51079-fd7b1d179c2c48eeb9e115f78ea771cb.html",
  ntGuardFee:
    "https://www.sw.ntpc.gov.tw/uploaddowndoc?dis=download&file=download%2F202504171046090.pdf&filedisplay=%E6%96%B0%E5%8C%97%E5%B8%82%E6%94%BF%E5%BA%9C%E7%A4%BE%E6%9C%83%E5%B1%80%E8%BE%A6%E7%90%86%E8%BA%AB%E5%BF%83%E9%9A%9C%E7%A4%99%E8%80%85%E7%9B%A3%E8%AD%B7%28%E8%BC%94%E5%8A%A9%29%E5%AE%A3%E5%91%8A%E8%81%B2%E8%AB%8B%E8%B2%BB%E5%8F%8A%E9%86%AB%E9%99%A2%E9%91%91%E5%AE%9A%E8%B2%BB%E8%A3%9C%E5%8A%A9%E5%AF%A6%E6%96%BD%E8%A8%88%E7%95%AB.pdf&flag=doc",
  civil: "https://law.moj.gov.tw/LawClass/LawParaDeatil.aspx?pcode=B0000001&bp=121",
  mojIntended: "https://www.moj.gov.tw/2204/2795/2796/58916/",
  mojTemplate: "https://www.moj.gov.tw/2204/2795/2796/37832/",
  fsc2026:
    "https://www.fsc.gov.tw/ch/home.jsp?id=96&parentpath=0,2&mcustomize=news_view.jsp&dataserno=202603260001&toolsflag=Y&dtable=News",
  fscWiki: "https://www.fsc.gov.tw/ch/home.jsp?id=940&parentpath=0,5&mcustomize=cyclopedia_view.jsp&dataserno=380",
  // 2026-11-18 追溯表第 28～30 項的來源（docs/查證表_目標頁改版項目_2026-11-18.md 第 14～16 項）
  judicialQ0446: "https://www.judicial.gov.tw/tw/lp-1654-1-xCat-04-1-60.html",
  trustLaw: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=I0020024",
  tphDementia: "https://www.tph.moj.gov.tw/4421/4475/632364/960864/post",
  reverseMortgage: "https://www.banking.gov.tw/ch/home.jsp?id=490&parentpath=0,8,489",
  homeHospice: "https://www.mohw.gov.tw/cp-6560-76095-1.html",
};

export const PLANNING_SECTIONS: readonly GuideSection[] = [
  {
    id: "court",
    title: "家人已經無法自己處理事情：向法院聲請監護或輔助",
    items: [
      {
        id: "guardianship",
        scope: "all",
        title: "監護宣告",
        lines: [
          {
            text: "家人已經不能和別人溝通、不了解別人表達的意思時，可以向法院聲請；法院會選出監護人當家人的法定代理人。",
            cite: [
              { url: U.guard, q: "自然人如有精神障礙或其他心智缺陷，不能與他 人溝通或不瞭解他人表達的意思" },
              { url: U.guard, q: "法院除了會同時選監護 人來擔任他（她）的法定代理人外" },
            ],
          },
          {
            text: "本人、配偶、四親等內的親屬、最近一年同住的其他親屬都可以聲請，向家人住所地或居所地的地方法院（少年及家事法院）提出。",
            cite: [
              { url: U.guard, q: "本人、配偶、四親等內之親屬(即父母、祖父母、子女、孫子女、兄 弟姊妹、堂兄弟姊妹等)、最近一年有共同居住事實之其他親屬" },
              { url: U.guard, q: "向應受監護宣告人之住所地或居所地的地方（少年及家事）法院提 出聲請。" },
            ],
          },
          {
            text: "要準備聲請狀、相關的人的戶籍謄本各 1 份、家人的醫生診斷證明或殘障手冊影本。",
            cite: [
              { url: U.guard, q: "(一) 聲請狀。" },
              { url: U.guard, q: "應受監護宣告之人、聲請人、擬擔任監護人及會同開具財產清冊 人的戶籍謄本各1 份。" },
              { url: U.guard, q: "(三) 應受監護宣告之人的醫生診斷證明或殘障手冊影本。" },
            ],
          },
          {
            text: "聲請費 1,500 元；法院會請醫師鑑定，鑑定費由聲請人先付。",
            cite: [
              { url: U.guard, q: "繳納聲請費用新臺 幣1,500 元。" },
              { url: U.guard, q: "法院為監護宣告之審理，會委請專業醫師為鑑定，鑑定費用需由 聲請人預納。" },
            ],
          },
          {
            text: "選定後 2 個月內要把家人的財產清冊交給法院；監護人不能拿家人的財產投資股票、基金，處分不動產要另外聲請法院許可。",
            cite: [
              { url: U.guard, q: "法院裁定監護宣告後，監護人及會同開具財產清冊人應於2 個 月內，聯名將受監護宣告人之財產清冊呈報法院" },
              { url: U.guard, q: "監護人不可拿受監護宣告人的財產去投資股票、基金等；如果要 處分受監護宣告人的不動產，要另外向法院聲請許可。" },
            ],
          },
          // 追溯表第 28 項：Q0446 問的是「家事非訟事件」，監護宣告屬家事事件法第四編（家事非訟程序）第十章
          {
            text: "可以自己向法院聲請。要委任代理人時，原則上委任律師。",
            cite: [{ url: U.judicialQ0446, q: "您可以自己處理，但如果想委任代理人，原則上應該委任律師代理。" }],
          },
          {
            text: "有疑問，可以向各地方（少年及家事）法院的訴訟輔導科洽詢。",
            cite: [{ url: U.guard, q: "或逕向各地方【少年及家事】法院訴訟輔導科洽詢" }],
          },
        ],
        links: [{ label: "司法院：如何聲請監護宣告", url: U.guard }],
      },
      {
        id: "assistance",
        scope: "all",
        title: "輔助宣告",
        lines: [
          {
            text: "家人生活還能自理，但理解和判斷能力明顯不足（例如容易被騙）時，可以聲請輔助宣告。",
            cite: [{ url: U.assist, q: "比方說，有輕度智能障礙，日常生活可以自 理，但容易被人利用詐騙等情形。聲請人可向法院聲請對其為輔助 之宣告。" }],
          },
          {
            text: "法院會選出輔助人；家人做借貸、訴訟等特定行為，要經輔助人同意才有效。",
            cite: [{ url: U.assist, q: "法院為輔助宣告時，會同時選輔助人來幫助受輔助宣告人處理事 情，像是受輔助宣告之人為某些特定行為（如消費借貸、訴訟行為 等，可詳閱民法第15 條之2），要經過輔助人的同意才生效。" }],
          },
          {
            text: "誰可以聲請、向哪個法院提出都和監護宣告相同；聲請費 1,500 元，鑑定費由聲請人先付。",
            cite: [
              { url: U.assist, q: "本人、配偶、四親等內之親屬(即父母、祖父母、子女、孫子女、兄 弟姊妹、堂兄弟姊妹等)、最近一年有共同居住事實之其他親屬" },
              { url: U.assist, q: "向應受輔助宣告人之住所地或居所地的地方（少年及家事）法院 提出聲請。" },
              { url: U.assist, q: "繳納聲請費用新臺 幣1,500 元。" },
              { url: U.assist, q: "法院為輔助宣告之審理，會委請專業醫師為鑑定，鑑定費用 需由聲請人預納。" },
            ],
          },
        ],
        links: [{ label: "司法院：如何聲請輔助宣告", url: U.assist }],
      },
      {
        id: "guard-fee-newtaipei",
        scope: "newtaipei",
        title: "新北市：聲請費與鑑定費補助",
        lines: [
          {
            text: "設籍新北市、18 歲以上、領有身心障礙證明，而且是低收入戶或中低收入戶的人，可以申請補助。",
            cite: [{ url: U.ntGuardFee, q: "三、補助對象：設籍新北市，18 歲以上，領有身心障礙證明並具備下列各款規定之一 者： （一） 具低收入戶或中低收入戶資格。" }],
          },
          {
            text: "法院聲請費與醫院鑑定費，每案最高補助 2 萬 5,000 元；醫院鑑定後 2 個月內向社會局身心障礙福利科申請。",
            cite: [
              { url: U.ntGuardFee, q: "補助法院聲請費(規費)及法院指定醫院鑑定費，每案最高以新臺幣 2 萬5,000 元整為上限。" },
              { url: U.ntGuardFee, q: "申請人(民眾或機構)應於醫院鑑定後2 個月內檢附相關申請文件" },
              { url: U.ntGuardFee, q: "（一） 受理窗口：本局身心障礙福利科。" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "acp",
    title: "趁家人還能表達，先談好醫療決定",
    items: [
      {
        id: "acp-what",
        scope: "all",
        title: "預立醫療照護諮商",
        lines: [
          {
            text: "趁還有清楚意識和表達能力時，先決定將來無法表達時要怎麼醫療照護。",
            cite: [{ url: U.acpNhi, q: "預立醫療照護諮商（Advance Care Planning, ACP）是在一個人仍具備清楚意識及表達能力的情形下，預先對未來可能失去表達能力時決定醫療照護方式。" }],
          },
          {
            text: "諮商時要有本人、至少一位二親等內的親屬、醫療委任代理人一起參加。",
            cite: [{ url: U.pam, q: "意願人、二親等內之親屬至少一人及醫療委任代理人應參與前項第一款預立醫療照護諮商。" }],
          },
          {
            text: "諮商後由醫療機構核章，再經公證或兩位見證人在場見證，並註記在健保卡上，預立醫療決定才算完成。",
            cite: [
              { url: U.pam, q: "一、經醫療機構提供預立醫療照護諮商，並經其於預立醫療決定上核章證明。" },
              { url: U.pam, q: "二、經公證人公證或有具完全行為能力者二人以上在場見證。" },
              { url: U.pam, q: "三、經註記於全民健康保險憑證。" },
            ],
          },
          {
            text: "醫療機構認為本人有心智缺陷或不是出於自願時，不能核章。",
            cite: [{ url: U.pam, q: "有事實足認意願人具心智缺陷或非出於自願者，不得為核章證明。" }],
          },
        ],
      },
      {
        id: "acp-nhi",
        scope: "all",
        title: "諮商費用：輕度失智可以由健保給付",
        lines: [
          {
            text: "輕度失智（臨床失智評估量表 0.5 至 1 分）屬於健保給付對象，每人一生一次，完成預立醫療決定簽署後由健保支付。",
            cite: [
              { url: U.acpNhi, q: "輕度失智症(臨床失智評估量表0.5至1分)" },
              { url: U.acpNhi, q: "提供每人終生一次「預立醫療照護諮商費」，完成預立醫療決定簽署者，由健保支付3,000點。" },
            ],
          },
          {
            text: "醫院門診與基層診所也可以做。全國有 285 家醫療機構提供諮商，名單在健保署網站可以查。",
            cite: [
              { url: U.acpNhi, q: "由住院擴大至醫院門診與基層診所服務" },
              { url: U.acpNhi, q: "目前全國計有285家醫療機構提供預立醫療照護諮商服務，民眾可至健保署全球資訊網查詢院所名單" },
            ],
          },
        ],
      },
      {
        id: "acp-taipei",
        scope: "taipei",
        title: "臺北市立聯合醫院的諮商門診",
        lines: [
          {
            text: "每人 2,250 元（60 分鐘），同行第 2 人起每人 800 元。",
            cite: [{ url: U.tpAcpList, q: "2,250元/60分鐘/人 同行第2人起：800元/人" }],
          },
          {
            text: "臨床失智評估量表（CDR）0.5 分以上的人，本人和一位主要照顧者全額免費。",
            cite: [{ url: U.tpAcpList, q: "「臨床失智症評估量表(CDR) 0.5分以 上」、急性後期整合照護計畫服務對象、長照 服務之日間照顧服務對象、罕見疾病患者等對 象之本人及一位主要照顧者。" }],
          },
          {
            text: "諮商團隊會評估失智家人能不能簽署；就算不能簽，家屬也可以和醫院討論之後的照顧方式。",
            cite: [{ url: U.tpechFaq, q: "諮商團隊會協助評估個案能否簽署一份有效之「預立醫療決定書」，即便無法完成，家屬仍可與醫院討論疾病後續中、長期的照顧方式，並形成醫病之間的共識。" }],
          },
        ],
        phones: [{ n: "(02)2555-3000 轉 2175", tel: "0225553000,2175", cite: { url: U.tpAcpList, q: "院本部：(02)2555-3000 轉2175" } }],
        links: [{ label: "臺北市諮商機構一覽表", url: U.tpAcpList }],
      },
      {
        id: "acp-newtaipei",
        scope: "newtaipei",
        title: "新北市立聯合醫院的諮商門診",
        lines: [
          {
            // 2026-11-21 反向數字檢查：「並邀請二親等內的親屬一起來」漏了「一~二人」，換成原文那一句（拿掉清單編號「(一)」）
            text: "要預約，至少三週前預約；當天帶健保卡。您必須邀請二親等內親屬至少一~二人，一起參與預立醫療照護諮商的溝通及討論過程。",
            cite: [
              { url: U.ntch, q: "不開放當天門診掛號，僅限預約至少三周前之諮商門診。" },
              { url: U.ntch, q: "諮商門診當天務必攜帶健保 IC 卡。" },
              { url: U.ntch, q: "(一)您必須邀請二親等內親屬至少一~二人，一起參與預立醫療照護諮商的溝通及討論過程。" },
            ],
          },
          {
            // 2026-11-21 反向數字檢查：原改寫句漏了「60 分鐘」「至多6人」「自付費用2000元」，整句換成兩段原文（原文前後相連）
            text: "本諮商門診-第一人:自費 3500元，第 2 人(含)以上同行：800 元/60 分鐘/人，至多6人。以新北市市民或於新北市就業之民眾為限。以團體諮商(2人以上)，則只補助第一人(補助費用1500元，自付費用2000元)。",
            cite: [
              { url: U.ntch, q: "本諮商門診-第一人:自費 3500元，第 2 人(含)以上同行：800 元/60 分鐘/人，至多6人。" },
              { url: U.ntch, q: "以新北市市民或於新北市就業之民眾為限。以團體諮商(2人以上)，則只補助第一人(補助費用1500元，自付費用2000元)" },
            ],
          },
        ],
        phones: [{ n: "02-29829111 分機 3583", tel: "0229829111,3583", cite: { url: U.ntch, q: "諮詢電話：02-29829111分機3583、3505" } }],
      },
    ],
  },
  {
    id: "hospice",
    title: "簽安寧緩和醫療意願書，註記在健保卡",
    items: [
      {
        id: "hospice-card",
        scope: "all",
        title: "預立安寧緩和醫療暨維生醫療抉擇意願書",
        lines: [
          {
            text: "成年、有行為能力的人可以簽。",
            cite: [{ url: U.hospice, q: "成年且具行為能力之人，得預立第四條之意願書。" }],
          },
          {
            text: "要有兩位以上具完全行為能力的人在場見證；執行安寧緩和醫療的醫療機構人員不能當見證人。",
            cite: [{ url: U.hospice, q: "意願書之簽署，應有具完全行為能力者二人以上在場見證。但實施安寧緩和醫療及執行意願人維生醫療抉擇之醫療機構所屬人員不得為見證人。" }],
          },
          {
            text: "可以向醫院服務台索取意願書，填好後把正本送回醫院辦理健保卡註記；也可以用自然人憑證線上申辦，申請後 3 到 5 天完成註記。",
            cite: [
              { url: U.dnrCard, q: "向各醫院的服務台索取「預立安寧緩和醫療暨維生醫療抉擇意願書」" },
              { url: U.dnrCard, q: "將正本送回索取醫院" },
              { url: U.hospiceApply, q: "自然人憑證及讀卡機" },
              { url: U.hospiceApply, q: "申請完成後3~5天完成註記" },
            ],
          },
          {
            text: "健保卡上的註記和意願書正本效力相同；想改變心意，隨時可以用書面撤回。",
            cite: [
              { url: U.hospice, q: "該意願註記之效力與意願書正本相同。" },
              { url: U.hospice, q: "意願人得隨時自行或由其代理人，以書面撤回其意願之意思表示。" },
            ],
          },
        ],
        phones: [{ n: "(02)2393-3298", tel: "0223933298", note: "郵寄申辦的資料處理小組", cite: { url: U.hospiceApply, q: "電話：(02)23933298" } }],
        links: [{ label: "線上或郵寄申辦", url: U.hospiceApply }],
      },
      // 追溯表第 30 項：新聞稿是 112 年（2023），沒給查詢頁網址，不放連結；「誰開轉介單」官方原文沒讀到，不寫
      {
        id: "home-hospice",
        scope: "all",
        title: "居家安寧",
        lines: [
          {
            text: "健保居家安寧的收案對象包括癌症、漸凍人、老年期及初老期器質性精神病、其他大腦變質、極重度失智等。",
            cite: [
              { url: U.homeHospice, q: "收案對象包括癌症、漸凍人、老年期及初老期器質性精神病、其他大腦變質、" },
              { url: U.homeHospice, q: "極重度失智" },
            ],
          },
          {
            text: "可以到健保署網站查各鄉鎮提供安寧療護的院所與院所 24 小時諮詢專線，由專業醫療團隊評估提供合適的安寧療護計畫。",
            cite: [{ url: U.homeHospice, q: "該署網站亦可查詢各鄉鎮提供安寧療護之院所及院所24小時諮詢專線，並由專業醫療團隊評估提供合適的安寧療護計畫。" }],
          },
        ],
      },
    ],
  },
  {
    id: "intended",
    title: "趁家人還清楚，先選好將來的監護人",
    items: [
      {
        id: "intended-guardian",
        scope: "all",
        title: "意定監護",
        lines: [
          {
            text: "本人在意思能力還健全時，和信任的人約定：將來受監護宣告時，由這個人當監護人。",
            cite: [{ url: U.mojIntended, q: "意定監護制度，是在本人之意思能力尚健全時，本人與受任人約定，於本人受監護宣告時，受任人允為擔任監護人" }],
          },
          {
            text: "本人和受任人要一起到公證人面前表明同意，由公證人作成公證書，契約才成立。",
            cite: [
              { url: U.civil, q: "意定監護契約之訂立或變更，應由公證人作成公證書始為成立。" },
              { url: U.civil, q: "前項公證，應有本人及受任人在場，向公證人表明其合意，始得為之。" },
            ],
          },
          {
            text: "法院宣告監護前，本人或受任人隨時可以撤回。法務部有契約參考範本可以下載。",
            cite: [
              { url: U.civil, q: "法院為監護之宣告前，意定監護契約之本人或受任人得隨時撤回之。" },
              { url: U.mojTemplate, q: "法務部表示，「意定監護契約參考範本」已置於該部全球資訊網，歡迎民眾下載參考利用。" },
            ],
          },
        ],
        links: [{ label: "法務部：意定監護契約參考範本", url: U.mojTemplate }],
      },
    ],
  },
  {
    id: "trust",
    title: "保護家人的財產",
    items: [
      {
        id: "trust",
        scope: "all",
        title: "安養信託",
        lines: [
          {
            text: "把財產交給信託業管理，用來支付安養與照護的生活需要。",
            cite: [{ url: U.fsc2026, q: "金管會鼓勵民眾善用安養信託，妥適規劃老年財產管理運用，透過信託制度保障財產安全，滿足安養與照護生活需求。" }],
          },
          {
            // 追溯表第 29 項：後面加信託法第 8 條但書
            text: "就算本人之後失去意思能力，信託關係也不會中斷。但信託契約另有訂定的，不在此限。",
            cite: [
              { url: U.fscWiki, q: "在信託制度下，即使當事人去世或喪失意思能力，信託關係仍不中斷。" },
              { url: U.trustLaw, q: "信託關係不因委託人或受託人死亡、破產或喪失行為能力而消滅。但信託行為另有訂定者，不在此限。" },
            ],
          },
          {
            text: "家屬可以協助失智患者辦理自益信託，以失智患者為信託人及受益人，把財產交給信託業者（或銀行信託部門）代管。",
            cite: [
              {
                url: U.tphDementia,
                q: "家屬可以協助失智患者辦理自益信託，以失智患者為信託人及受益人，將財產交給信託業者(或銀行信託部門)代管",
              },
            ],
          },
          {
            text: "到 114 年底，有 30 家信託業者提供安養信託。",
            cite: [{ url: U.fsc2026, q: "截至114年底止，已有30家信託業者提供安養信託商品" }],
          },
        ],
      },
      {
        id: "reverse-mortgage",
        scope: "all",
        title: "以房養老",
        lines: [
          {
            text: "商業型以房養老貸款，是年長者把自己的不動產設定抵押給銀行等金融機構，由銀行等金融機構每月撥付固定金額養老金，到期償還全部貸款本息。",
            cite: [
              {
                url: U.reverseMortgage,
                q: "商業型以房養老貸款係由年長者提供自己既有之不動產設定抵押權予銀行等金融機構，於貸款存續期間內，由銀行等金融機構每月撥付固定金額養老金(即固定本金)，作為老年生活保障之補充性措施，以安定年長者生活，並於到期日償還全部貸款本息。",
              },
            ],
          },
        ],
      },
    ],
  },
];
