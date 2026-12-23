// 照護資源入口的型別。欄位名稱沿用 docs/prototypes/care-entry-v2/index.html 的名稱。

/** 目前只收錄雙北。 */
export type CityCode = "taipei" | "newtaipei";

/** 電話：n 是畫面上顯示的號碼，tel 是撥號用的號碼（分機用逗號接在後面），note 是官方的備註。 */
export interface Phone {
  n: string;
  tel: string;
  note?: string;
}

/** 第一步的管道：online 線上、phone 電話、onsite 現場；官方原文沒寫就不放。 */
export type FirstChannel = "online" | "phone" | "onsite";

/** 照顧需求分類（TOPICS 的值）。 */
export type Topic = "白天有人照顧" | "讓自己喘口氣" | "出門就醫" | "輔具與居家改善" | "經濟補助" | "預防走失" | "其他";

/** 一項服務在某個縣市的資料。官方頁面沒寫的欄位就沒有。 */
export interface CityService {
  /** 第一步的管道 */
  first?: FirstChannel;
  /** 可以郵寄申請 */
  mail?: boolean;
  /** 長照申請那一步之外，這項服務自己還有要做的事 */
  extra?: boolean;
  /** 這個縣市的一句說明；和全國相同就不寫 */
  what?: string;
  /** 說明下方再補的句子（2026-11-18 追溯表改版加的；文字與出處在 lib/care/revisions.ts） */
  whatMore?: readonly string[];
  /** 怎麼申請 */
  step1?: string;
  /** 申請網址 */
  url?: string;
  /** 另一個可以申請的網址 */
  alsoUrl?: string;
  phones?: Phone[];
  /** 去哪裡 */
  where?: string;
  /** 要準備的文件 */
  prep?: string[];
  /** 誰會聯絡你 */
  who?: string;
  /** 申請之後 */
  later?: string[];
  /** 其他說明 */
  more?: string[];
  /** 資料來源網址 */
  src?: string;
  /** 手鍊：現場可領的地點 */
  sites?: string[];
  /** 手鍊：申請書下載網址 */
  form?: string;
  /** 手鍊：費用 */
  fee?: string;
}

/** 一項服務：外層放全國相同的欄位，city 底下放各縣市不同的欄位。 */
export interface Service {
  id: string;
  name: string;
  sub?: string;
  topic: Topic;
  /** 需要長照等級才能用（true）、不需要（false）、原文沒寫（null） */
  ltc: boolean | null;
  what: string;
  /** 全國相同的說明下方再補的句子（2026-11-18 追溯表改版加的；文字與出處在 lib/care/revisions.ts） */
  whatMore?: readonly string[];
  city: Record<CityCode, CityService>;
}

/** 逐欄出處：fields 是這段引文支持的欄位，quote 是官方頁面原文，url 是該頁網址。 */
export interface Cite {
  fields: string[];
  url: string;
  quote: string;
}

/** 資料來源：名稱、網址、查核日。 */
export interface SourceRef {
  label: string;
  url: string;
  checked: string;
}

/** 一個縣市的長照申請資料。 */
export interface CityInfo {
  name: string;
  gov: string;
  /** 線上申請網址 */
  ltcApply: string;
  /** 查申辦進度網址 */
  ltcProgress: string;
  /** 親洽的地方 */
  walkIn: string;
  /** 申請要準備的文件 */
  ltcPrep: string[];
  /** 誰會聯絡你 */
  ltcWho: string;
  /** 已有長照等級時誰會聯絡你 */
  haveWho: string;
  /** 官方有寫的時間 */
  ltcTime: string;
  phones1966: Phone;
}

/** 附近的失智單位：cc 共照中心、unit 據點。 */
export type UnitType = "cc" | "unit";

export interface CareUnit {
  name: string;
  phone: string;
  /** 撥號用的號碼，分機用逗號接在後面 */
  tel: string;
  /** 服務時間（官方通訊錄有寫才有） */
  hours?: string;
  /** 行政區（新北名單有） */
  district?: string;
}

/** 經濟身分：unknown 不知道（用一般戶計算）、class1 第一類、class2 第二類、class3 一般戶。 */
export type Ident = "unknown" | "class1" | "class2" | "class3";

export interface LtcRates {
  source: string;
  /** 自付比例（%） */
  copayPct: { class1: number; class2: number; class3: number };
  /** 照顧及專業服務每月額度，key 是長照需要等級 2～8 */
  quota: Record<number, number>;
  foreignQuotaPct: number;
  /** 日間照顧、家庭托顧的全日單價（含自付） */
  dayFull: Record<number, number>;
  familyFull: Record<number, number>;
  /** 居家服務常用項目：[代碼, 名稱, 每次單價] */
  home: ReadonlyArray<readonly [string, string, number]>;
}

/* ===== 判斷題 ===== */

export type QuestionId = "stage" | "dx" | "life" | "inpatient" | "elder" | "city";
/** 單選題的跳過用空字串（原型的作法）；沒問到的題目是 undefined。 */
export type StageAnswer = "none" | "waiting" | "cm" | "unsure" | "";
export type DxAnswer = "confirmed" | "suspect" | "unsure" | "none" | "";
export type LifeAnswer = "most" | "some" | "rarely" | "unsure" | "";
export type InpatientAnswer = "yes" | "no" | "";
export type ElderChoice = "age65" | "indigenous" | "cert" | "none" | "unsure";

export interface Answers {
  stage?: StageAnswer;
  dx?: DxAnswer;
  life?: LifeAnswer;
  inpatient?: InpatientAnswer;
  /** 複選；跳過是空陣列 */
  elder?: ElderChoice[];
  city?: CityCode;
  district?: string;
}

/** 結果表的列號：1 聯絡個管師、2 等到家評估、3 失智據點、4 共照中心、5 長照還不急、6 出院準備小組、7 資料不足打 1966、8 線上申請（已確診）、9 線上申請（符合身分）、10 共照中心協助確診、11 缺身分打 1966、12 身分不確定打 1966。 */
export type ResultId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/* ===== 結果頁文字 ===== */

/** 連結目標：該縣市的線上申請網址或查進度網址（CITY[city].ltcApply／ltcProgress）。 */
export type LinkTarget = "ltcApply" | "ltcProgress";

/** 一句話裡的一段：純文字、粗體小標、連結。每一段文字都逐字出自原型。 */
export type TextPart = string | { b: string } | { link: LinkTarget; label: string };
export type Text = string | TextPart[];

/** 主要按鈕。near 是「打給附近第一家單位」：找得到單位就用 label，找不到就改用 fallbackLabel 與 fallbackTel。 */
export type ResultCta =
  | { kind: "tel"; label: string; tel: string }
  | { kind: "url"; label: string; to: LinkTarget }
  | { kind: "anchor"; label: string; href: string }
  | { kind: "near"; label: string; fallbackLabel: Text; fallbackTel: string };

/** 同時可以做／也可以看的卡片。when 為 dxSuspect 時，只有「還沒確診、懷疑或不確定」才出現。 */
export interface ResultCodo {
  when?: "dxSuspect";
  title: string;
  body: Text;
  tel?: { n: string; tel: string };
  button?: { act: string; label: string };
}

/** 每個縣市不同的欄位，蓋過 ResultEntry 的同名欄位。 */
export interface ResultCityPart {
  lead?: Text;
  cta?: ResultCta;
  how?: Text[];
  after?: string[];
  codo?: ResultCodo;
}

/** 一個結果頁。applied 是主要按鈕下方「這算不算申請長照」那一句。 */
export interface ResultEntry {
  title: string;
  /** 說明句；縣市不同時寫在 city 底下 */
  lead?: Text;
  /** 主要按鈕；縣市不同時寫在 city 底下 */
  cta?: ResultCta;
  /** 結果是共照中心或據點時，要列附近的單位 */
  near?: "unit" | "cc";
  how?: Text[];
  applied: string;
  after?: string[];
  afterNote?: string;
  codo?: ResultCodo;
  city?: Partial<Record<CityCode, ResultCityPart>>;
}

/** 把縣市不同的欄位合併後的結果頁。 */
export interface ResolvedResult {
  id: ResultId;
  title: string;
  lead: Text;
  cta: ResultCta;
  near?: "unit" | "cc";
  how: Text[];
  applied: string;
  after: string[];
  afterNote: string;
  codo?: ResultCodo;
}
