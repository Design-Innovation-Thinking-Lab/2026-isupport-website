import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../app/generated/prisma/client";
import { assertLocalDatabaseUrl } from "./local-db-guard";
import {
  E2E_EMAIL_DOMAIN,
  E2E_EMAIL_PREFIX,
  E2E_PASSWORD,
  E2E_STUDY_ID_PREFIX,
  e2eEmail,
  e2eStudyId,
  type E2eRole,
} from "./test-env";

// 收案驗收測試直接對本機資料庫建帳號與清理。
// 每次建立連線前都再檢查一次 DATABASE_URL 是本機；刪除一律限定在 e2e 前綴的資料。
// desktop 與 phone 兩個 project 可能同時跑，所以各自的資料用 project 名稱區分，
// 各自清理時只刪自己那份；整輪開始前才用前綴清掉上一輪殘留。
//
// 這個檔案載入 Prisma 產生的用戶端（ESM，含 import.meta），Playwright 的 CommonJS 載入器讀不了，
// 所以只由 study-db-cli.ts 在 tsx 子行程裡使用；測試端透過 study-db-runner.ts 呼叫。

export function createE2eDb() {
  const url = process.env.DATABASE_URL;
  assertLocalDatabaseUrl(url);
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url! }) });
}

export type E2eDb = ReturnType<typeof createE2eDb>;

/**
 * 刪除 e2e 建立的資料（可重複執行）。
 * 給 projectName 只刪那個 project 的資料；不給就刪所有 e2e 前綴的資料。
 */
export async function cleanupE2eData(db: E2eDb, projectName?: string): Promise<void> {
  const users = await db.user.findMany({
    where: projectName
      ? { emailAddress: { in: [e2eEmail("participant", projectName), e2eEmail("staff", projectName), e2eEmail("admin", projectName)] } }
      : { emailAddress: { startsWith: E2E_EMAIL_PREFIX, endsWith: E2E_EMAIL_DOMAIN } },
    select: { id: true, emailAddress: true },
  });
  const userIds = users.map((u) => u.id);

  const participants = await db.participant.findMany({
    where: {
      OR: [
        projectName
          ? { studyId: e2eStudyId(projectName) }
          : { studyId: { startsWith: E2E_STUDY_ID_PREFIX } },
        { userId: { in: userIds } },
      ],
    },
    select: { id: true },
  });
  const participantIds = participants.map((p) => p.id);

  // 子表先刪：電話紀錄、瀏覽、登入、個人資料，最後才是受測者與帳號。
  await db.contactLog.deleteMany({
    where: { OR: [{ participantId: { in: participantIds } }, { staffUserId: { in: userIds } }] },
  });
  await db.pageView.deleteMany({ where: { userId: { in: userIds } } });
  await db.loginEvent.deleteMany({ where: { userId: { in: userIds } } });
  await db.authSession.deleteMany({ where: { userId: { in: userIds } } });
  await db.profile.deleteMany({ where: { userId: { in: userIds } } });
  await db.participant.deleteMany({ where: { id: { in: participantIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });

  // 登入與綁定的次數限制（鍵值含信箱或帳號編號）
  await db.rateLimit.deleteMany({
    where: {
      OR: [
        ...users.map((u) => ({ key: `login:${u.emailAddress}` })),
        ...userIds.map((id) => ({ key: `join:user:${id}` })),
      ],
    },
  });
}

/** 建立一個信箱已驗證、有密碼的測試帳號（研究助理或受測者）。 */
export async function createE2eAccount(
  db: E2eDb,
  role: E2eRole,
  projectName: string,
): Promise<{ id: number; email: string }> {
  const email = e2eEmail(role, projectName);
  const user = await db.user.create({
    data: {
      emailAddress: email,
      passwordDigest: await bcrypt.hash(E2E_PASSWORD, 4),
      emailVerifiedAt: new Date(),
      isResearchStaff: role === "staff",
      isAdmin: role === "admin",
    },
    select: { id: true },
  });
  return { id: user.id, email };
}

/** e2e 前綴資料筆數（清理後應全為 0）。 */
export async function countE2eData(db: E2eDb): Promise<Record<string, number>> {
  const users = await db.user.findMany({
    where: { emailAddress: { startsWith: E2E_EMAIL_PREFIX, endsWith: E2E_EMAIL_DOMAIN } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  return {
    users: users.length,
    participants: await db.participant.count({ where: { studyId: { startsWith: E2E_STUDY_ID_PREFIX } } }),
    profiles: await db.profile.count({ where: { userId: { in: userIds } } }),
    contactLogs: await db.contactLog.count({ where: { staffUserId: { in: userIds } } }),
    pageViews: await db.pageView.count({ where: { userId: { in: userIds } } }),
    loginEvents: await db.loginEvent.count({ where: { userId: { in: userIds } } }),
    rateLimits: await db.rateLimit.count({ where: { key: { startsWith: `login:${E2E_EMAIL_PREFIX}` } } }),
  };
}
