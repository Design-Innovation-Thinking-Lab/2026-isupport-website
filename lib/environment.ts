export const REQUIRED_ENVIRONMENT_VARIABLES = [
  "DATABASE_URL",
  "NEXTAUTH_SECRET",
  "AUTH_SECRET",
  "NEXTAUTH_URL",
  "LINE_CLIENT_ID",
  "LINE_CLIENT_SECRET",
  "NEXT_PUBLIC_GA_ID",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
] as const;

export type RequiredEnvironmentVariable =
  (typeof REQUIRED_ENVIRONMENT_VARIABLES)[number];

// 收案功能（spec: study-enrollment）用的環境變數。沒設也不影響網站啟動，所以不列進上面的必要清單、
// 啟動時也不會警告；沒設時各功能的行為如下。值只放在 Vercel 設定或本機 .env，不寫進程式或版本庫。
export const STUDY_ENVIRONMENT_VARIABLES = {
  // 前測 Google Form 匯入 API（POST /api/research/form-import）的共用密鑰，
  // Apps Script 以 `Authorization: Bearer <值>` 呼叫。沒設時匯入 API 一律回 500 not_configured。
  FORM_IMPORT_SECRET: "form-import 的共用密鑰",
  // 後測 Google Form 的預填網址，其中 `{studyId}` 會被換成受測者的研究編號（只換編號，不帶姓名電話）。
  // NEXT_PUBLIC_ 開頭的值在 build 時就寫進程式，改了要重新部署。沒設時受測者會員頁寫「後測問卷連結還沒準備好」。
  NEXT_PUBLIC_POSTTEST_FORM_URL: "後測表單網址，含 {studyId} 預留位置",
  // 受測者會員頁底部顯示的研究團隊聯絡方式（Email 或電話的文字）。同樣在 build 時寫進程式。沒設時不顯示這一行。
  NEXT_PUBLIC_RESEARCH_CONTACT: "研究團隊聯絡方式",
} as const;

export function checkRequiredEnvironmentVariables(
  environment: Readonly<Record<string, string | undefined>>
): readonly RequiredEnvironmentVariable[] {
  return REQUIRED_ENVIRONMENT_VARIABLES.filter((key) => {
    const value = environment[key];
    return value === undefined || value.trim() === "";
  });
}

export function reportMissingEnvironmentVariables(
  environment: Readonly<Record<string, string | undefined>> = process.env,
  warn: (message: string) => void = console.warn
): void {
  for (const key of checkRequiredEnvironmentVariables(environment)) {
    warn(`Missing required environment variable: ${key}`);
  }
}
