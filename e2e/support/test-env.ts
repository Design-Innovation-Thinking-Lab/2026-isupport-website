// 收案驗收測試用的環境變數測試值（假值，不是任何真實設定，也不寫進 .env）。
//
// 三個值都由 playwright.config.ts 的 webServer.env 傳給 next start。
// NEXT_PUBLIC_* 在 build 時有設定就會被寫死進程式，所以 build 要帶同樣兩個值（CI 設在 ci.yml 的 e2e job）：
//
//   PowerShell:
//     $env:NEXT_PUBLIC_POSTTEST_FORM_URL = 'https://forms.example.test/posttest?id={studyId}'
//     $env:NEXT_PUBLIC_RESEARCH_CONTACT = 'e2e-contact@example.test'
//     npm run build
//   Bash:
//     NEXT_PUBLIC_POSTTEST_FORM_URL='https://forms.example.test/posttest?id={studyId}' \
//     NEXT_PUBLIC_RESEARCH_CONTACT='e2e-contact@example.test' npm run build
//
// 沒帶後測網址，會員頁沒有後測連結；聯絡方式若 build 時是別的值，畫面會顯示那個值。兩種都會讓 study-enrollment 失敗。

export const E2E_FORM_IMPORT_SECRET = "e2e-only-import-secret";
export const E2E_POSTTEST_FORM_URL = "https://forms.example.test/posttest?id={studyId}";
export const E2E_RESEARCH_CONTACT = "e2e-contact@example.test";

/** e2e 建立的所有資料都用這個前綴，清理只認它。 */
export const E2E_STUDY_ID_PREFIX = "E2E-";
export const E2E_EMAIL_PREFIX = "e2e-";
export const E2E_EMAIL_DOMAIN = "@example.test";

/** 測試帳號共用的密碼（只存在本機 e2e 資料庫，雜湊後寫入）。 */
export const E2E_PASSWORD = "e2e-Test-Passw0rd!";

export type E2eRole = "participant" | "staff" | "admin";

/** 測試帳號信箱：desktop 與 phone 各一組，才能同時跑。 */
export function e2eEmail(role: E2eRole, projectName: string): string {
  return `${E2E_EMAIL_PREFIX}${role}-${projectName}${E2E_EMAIL_DOMAIN}`;
}

/** 測試用研究編號，例如 E2E-F01-DESKTOP。 */
export function e2eStudyId(projectName: string): string {
  return `${E2E_STUDY_ID_PREFIX}F01-${projectName.toUpperCase()}`;
}
