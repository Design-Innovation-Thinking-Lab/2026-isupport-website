import { assertLocalDatabaseUrl } from "./support/local-db-guard";
import { cleanupE2e } from "./support/study-db-runner";

// 第二道保險：playwright.config.ts 載入時已經檢查過一次（那時伺服器還沒啟動）。
// 這裡再檢查一次，涵蓋設定檔之後環境變數被改動的情況。
// 檢查通過後，清掉上一輪（可能中途當掉）留下的 e2e 前綴資料。
export default function globalSetup() {
  assertLocalDatabaseUrl(process.env.DATABASE_URL);
  cleanupE2e();
}
