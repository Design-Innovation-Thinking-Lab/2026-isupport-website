import { execFileSync } from "node:child_process";
import path from "node:path";
import { assertLocalDatabaseUrl } from "./local-db-guard";

// 在 tsx 子行程裡執行 study-db-cli.ts（原因見 study-db.ts 開頭）。
// 呼叫前先檢查 DATABASE_URL 是本機；子行程裡的 createE2eDb 會再檢查一次。

const ROOT = process.cwd();
const TSX = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const CLI = path.join(ROOT, "e2e", "support", "study-db-cli.ts");

function run<T>(...args: string[]): T {
  assertLocalDatabaseUrl(process.env.DATABASE_URL);
  const output = execFileSync(process.execPath, [TSX, CLI, ...args], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const lastLine = output.trim().split(/\r?\n/).pop() ?? "{}";
  return JSON.parse(lastLine) as T;
}

export type E2eAccounts = {
  participant: { id: number; email: string };
  staff: { id: number; email: string };
  /** 管理員：只用在「下載資料只給管理員」的情境 */
  admin: { id: number; email: string };
};

/** 刪 e2e 資料：給 projectName 只刪那個 project 的，不給就刪全部 e2e 前綴資料。 */
export function cleanupE2e(projectName?: string): void {
  run<{ ok: true }>("cleanup", ...(projectName ? [projectName] : []));
}

export function createE2eAccounts(projectName: string): E2eAccounts {
  return run<E2eAccounts>("create-accounts", projectName);
}

export function countE2e(): Record<string, number> {
  return run<Record<string, number>>("count");
}
