// 研究資料收集的共用定義（前端晶片選項與後端白名單校驗共用單一來源）。

// 知情同意書版本。同意書內容改版時更新此常數，
// 使版本比對可於未來重新徵得使用者同意。
export const RESEARCH_CONSENT_VERSION = "2026-07-v1";

// 知情同意書全文連結（實際來源待研究團隊提供後替換）。
export const RESEARCH_CONSENT_DOC_URL = "/research-consent";

// 研究流程的兩個開關。研究者 2026-11-01 決定 V3 現階段只請使用者回答知情同意，先不問人口學基本資料。
// 整個研究流程：關閉時登入後不跳出任何研究畫面，新手導覽也不等它。
export const RESEARCH_FLOW_ENABLED = true;
// 人口學問題（年齡、性別等五題）：關閉時按「同意」後直接結束，不接著問。要收基本資料時改成 true。
export const DEMOGRAPHICS_PROMPT_ENABLED = false;

export interface DemographicOption {
  value: string;
  label: string;
}

// 年齡區間（照護者學習平台：下端收合、上端拆開）。
export const AGE_BRACKETS: readonly DemographicOption[] = [
  { value: "18-29", label: "18–29 歲" },
  { value: "30-39", label: "30–39 歲" },
  { value: "40-49", label: "40–49 歲" },
  { value: "50-59", label: "50–59 歲" },
  { value: "60-69", label: "60–69 歲" },
  { value: "70-79", label: "70–79 歲" },
  { value: "80+", label: "80 歲以上" },
];

export const GENDERS: readonly DemographicOption[] = [
  { value: "female", label: "女" },
  { value: "male", label: "男" },
  { value: "other", label: "其他" },
  { value: "undisclosed", label: "不願透露" },
];

export const EDUCATION_LEVELS: readonly DemographicOption[] = [
  { value: "junior_high_below", label: "國中以下" },
  { value: "senior_high", label: "高中職" },
  { value: "college", label: "專科／大學" },
  { value: "graduate_above", label: "研究所以上" },
  { value: "undisclosed", label: "不願透露" },
];

// 居住縣市（沿用 onboarding 表單既有清單；值即為顯示的縣市名）。
export const CITIES: readonly string[] = [
  "台北市", "新北市", "桃園市", "台中市", "台南市", "高雄市",
  "基隆市", "新竹市", "嘉義市", "新竹縣", "苗栗縣", "彰化縣",
  "南投縣", "雲林縣", "嘉義縣", "屏東縣", "宜蘭縣", "花蓮縣",
  "台東縣", "澎湖縣", "金門縣", "連江縣",
];

export const OCCUPATIONS: readonly DemographicOption[] = [
  { value: "medical_care", label: "醫療照護" },
  { value: "public_edu", label: "軍公教" },
  { value: "business_service", label: "工商服務業" },
  { value: "agriculture", label: "農林漁牧" },
  { value: "homemaker", label: "家管" },
  { value: "student", label: "學生" },
  { value: "retired", label: "退休" },
  { value: "other", label: "其他" },
  { value: "undisclosed", label: "不願透露" },
];

// 各人口學欄位的允許值集合，供後端白名單校驗使用。
export const DEMOGRAPHIC_ALLOWED_VALUES = {
  ageBracket: AGE_BRACKETS.map((o) => o.value),
  gender: GENDERS.map((o) => o.value),
  educationLevel: EDUCATION_LEVELS.map((o) => o.value),
  city: CITIES,
  occupation: OCCUPATIONS.map((o) => o.value),
} as const;

export type DemographicField = keyof typeof DEMOGRAPHIC_ALLOWED_VALUES;

// 判斷某欄位的值是否合法（null / undefined 視為未填，屬合法的「略過」）。
export function isAllowedDemographicValue(
  field: DemographicField,
  value: unknown,
): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value !== "string") return false;
  return (DEMOGRAPHIC_ALLOWED_VALUES[field] as readonly string[]).includes(value);
}

// 由選項清單將代碼值轉為顯示標籤（供個人資料頁、後台顯示重用）。
export function labelFor(
  options: readonly DemographicOption[],
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  return options.find((o) => o.value === value)?.label ?? value;
}
