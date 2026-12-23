import { loadEnvConfig } from "@next/env";
import { cleanupE2eData, countE2eData, createE2eAccount, createE2eDb } from "./study-db";

// 由 study-db-runner.ts 以 tsx 子行程呼叫：
//   cleanup [projectName]      刪 e2e 資料（不給 projectName 就刪全部 e2e 前綴資料）
//   create-accounts <project>  先清掉該 project 的舊資料，再建一組受測者、研究助理與管理員帳號，印出 JSON
//   count                      印出 e2e 前綴資料筆數 JSON
// 連線字串只從環境變數讀，且 createE2eDb 會先確認是本機。

async function main() {
  loadEnvConfig(process.cwd(), false);
  const [command, projectName] = process.argv.slice(2);
  const db = createE2eDb();
  try {
    if (command === "cleanup") {
      await cleanupE2eData(db, projectName || undefined);
      console.log(JSON.stringify({ ok: true }));
    } else if (command === "create-accounts") {
      if (!projectName) throw new Error("create-accounts 需要 project 名稱");
      // 先清掉同一個 project 上一輪可能留下的資料，再建帳號
      await cleanupE2eData(db, projectName);
      const participant = await createE2eAccount(db, "participant", projectName);
      const staff = await createE2eAccount(db, "staff", projectName);
      const admin = await createE2eAccount(db, "admin", projectName);
      console.log(JSON.stringify({ participant, staff, admin }));
    } else if (command === "count") {
      console.log(JSON.stringify(await countE2eData(db)));
    } else {
      throw new Error(`未知的指令：${command}`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
