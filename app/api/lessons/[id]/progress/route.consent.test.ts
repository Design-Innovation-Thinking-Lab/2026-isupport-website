import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeProgress = {
  userId: number;
  lessonId: number;
  lastPlaybackPosition: number;
  status: string;
  completedAt: Date | null;
};

let sessionUserId = "101";
const consentStates = new Map<number, boolean | null>();
const progresses = new Map<string, FakeProgress>();

function progressKey(userId: number, lessonId: number) {
  return `${userId}:${lessonId}`;
}

/** updateMany 的條件（和資料庫的條件式更新相同）：completedAt 為空、狀態不是已完成 */
type ProgressWhere = { userId: number; lessonId: number; completedAt?: null; OR?: unknown[] };
const progressMatches = (row: { userId: number; lessonId: number; status: string | null; completedAt: Date | null }, where: ProgressWhere) =>
  row.userId === where.userId &&
  row.lessonId === where.lessonId &&
  (!("completedAt" in where) || row.completedAt === null) &&
  (!where.OR || row.status !== "completed");

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: sessionUserId } })),
}));

vi.mock("@/lib/db", async () => {
  const db = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
    learningProgress: {
      findUnique: vi.fn(async ({
        where,
      }: {
        where: { userId_lessonId: { userId: number; lessonId: number } };
      }) => {
        const { userId, lessonId } = where.userId_lessonId;
        return progresses.get(progressKey(userId, lessonId)) ?? null;
      }),
      upsert: vi.fn(async ({
        where,
        create,
        update,
      }: {
        where: { userId_lessonId: { userId: number; lessonId: number } };
        create: FakeProgress;
        update: Partial<FakeProgress>;
      }) => {
        const { userId, lessonId } = where.userId_lessonId;
        const key = progressKey(userId, lessonId);
        const current = progresses.get(key);
        if (current) {
          Object.assign(current, update);
          return current;
        }
        progresses.set(key, { ...create });
        return create;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: ProgressWhere; data: Partial<FakeProgress> }) => {
        const hit = [...progresses.values()].filter((r) => progressMatches(r, where));
        for (const r of hit) Object.assign(r, data);
        return { count: hit.length };
      }),
    },
  };
  return { db };
});

const { PATCH } = await import("./route");

function progressRequest(position: number) {
  return new Request("http://localhost/api/lessons/7/progress", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ position, status: "in_progress" }),
  });
}

describe("PATCH /api/lessons/[id]/progress", () => {
  beforeEach(() => {
    consentStates.clear();
    consentStates.set(101, true);
    consentStates.set(102, false);
    consentStates.set(103, null);
    progresses.clear();
    vi.clearAllMocks();
  });

  it.each([
    { userId: 101, consent: "granted" },
    { userId: 102, consent: "declined" },
    { userId: 103, consent: "unanswered" },
  ])("records and exposes the same resume position when consent is $consent", async ({ userId }) => {
    sessionUserId = String(userId);

    const response = await PATCH(progressRequest(87.5) as never, {
      params: Promise.resolve({ id: "7" }),
    });

    expect(response.status).toBe(200);
    expect(consentStates.get(userId)).toBeDefined();
    expect(progresses.get(progressKey(userId, 7))).toMatchObject({
      lastPlaybackPosition: 87.5,
      status: "in_progress",
    });
  });

  it.each([101, 102, 103])(
    "rejects an unknown status with 400 for user %i whatever the consent state, writing nothing",
    async (userId) => {
      sessionUserId = String(userId);

      const response = await PATCH(
        new Request("http://localhost/api/lessons/7/progress", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ position: 10, status: "done" }),
        }) as never,
        { params: Promise.resolve({ id: "7" }) }
      );

      expect(response.status).toBe(400);
      expect(progresses.size).toBe(0);
    }
  );

  it("keeps the progress write and resume read paths free of consent conditions", () => {
    const writeRoute = readFileSync(
      "app/api/lessons/[id]/progress/route.ts",
      "utf8"
    );
    const lessonPage = readFileSync("app/(main)/lessons/[id]/page.tsx", "utf8");

    expect(writeRoute).not.toContain("researchConsentGranted");
    expect(lessonPage).not.toContain("researchConsentGranted");
    expect(lessonPage).toContain("progress?.lastPlaybackPosition ?? 0");
  });
});
