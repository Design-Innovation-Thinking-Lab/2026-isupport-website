import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";
import { assertLocalDatabaseUrl } from "./e2e/support/local-db-guard";
import {
  E2E_FORM_IMPORT_SECRET,
  E2E_POSTTEST_FORM_URL,
  E2E_RESEARCH_CONTACT,
} from "./e2e/support/test-env";

// e2e 會建立與刪除資料：先用 next start 實際會用的順序載入 .env 檔，
// 解析出真正會被用到的 DATABASE_URL，不是本機就在啟動伺服器之前中止整輪測試。
loadEnvConfig(process.cwd(), false);
assertLocalDatabaseUrl(process.env.DATABASE_URL);

const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

// Runs against a production build, so run `npm run build` first.
// 收案驗收（study-enrollment）要求 build 時帶 NEXT_PUBLIC_POSTTEST_FORM_URL，見 e2e/support/test-env.ts。
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  globalSetup: "./e2e/global-setup.ts",
  forbidOnly: true,
  // Rare blank page after client navigation (about 1 in 60 runs, cause unknown).
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: baseURL,
    timeout: 60_000,
    reuseExistingServer: false,
    // 只在測試行程設定的假值；伺服器端讀得到，不寫進 .env。
    env: {
      FORM_IMPORT_SECRET: E2E_FORM_IMPORT_SECRET,
      NEXT_PUBLIC_POSTTEST_FORM_URL: E2E_POSTTEST_FORM_URL,
      NEXT_PUBLIC_RESEARCH_CONTACT: E2E_RESEARCH_CONTACT,
    },
  },
});
