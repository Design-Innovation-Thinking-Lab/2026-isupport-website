// e2e 會建立與刪除資料，只能對本機資料庫跑。
// 這支檢查在整輪測試開始前呼叫（playwright.config.ts 與 e2e/global-setup.ts），
// host 不是本機就直接丟錯中止。錯誤訊息刻意不含連線字串，也不含 host，避免帳密或主機名進到 log。

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);

// 連線字串的查詢參數可以另外指定主機（pg 會採用），一律視為不安全。
const HOST_OVERRIDE_PARAMS = ["host", "hostaddr"];

const REFUSAL = "e2e 只能連本機資料庫（127.0.0.1 或 localhost），已中止整輪測試。";

export function assertLocalDatabaseUrl(databaseUrl: string | undefined): void {
  if (!databaseUrl || databaseUrl.trim() === "") {
    throw new Error(`${REFUSAL} 原因：DATABASE_URL 沒有設定，無法確認連到哪裡。`);
  }

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl.trim());
  } catch {
    throw new Error(`${REFUSAL} 原因：DATABASE_URL 格式無法解析。`);
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error(`${REFUSAL} 原因：DATABASE_URL 不是 PostgreSQL 連線字串。`);
  }

  for (const name of HOST_OVERRIDE_PARAMS) {
    if (parsed.searchParams.has(name)) {
      throw new Error(`${REFUSAL} 原因：DATABASE_URL 的查詢參數另外指定了主機。`);
    }
  }

  if (!LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(REFUSAL);
  }
}
