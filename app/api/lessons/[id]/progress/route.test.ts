import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type ProgressRow = {
  userId: number;
  lessonId: number;
  lastPlaybackPosition: number;
  status: string;
  completedAt: Date | null;
};

type EventRow = {
  id: number;
  userId: number;
  lessonId: number;
  kind: string;
  playbackPosition: number;
  createdAt: Date;
};

const progressRows = new Map<string, ProgressRow>();
const events: EventRow[] = [];
let sessionUserId: string | null = "42";
let failEventCreation = false;
/** 測試用：寫「已完成」狀態那一步失敗（模擬資料庫短暫錯誤） */
let failStatusWrite = false;

const keyFor = (userId: number, lessonId: number) => `${userId}:${lessonId}`;

/** updateMany 的條件（和資料庫的條件式更新相同）：completedAt 為空、狀態不是已完成 */
type ProgressWhere = { userId: number; lessonId: number; completedAt?: null; OR?: unknown[] };
const progressMatches = (row: { userId: number; lessonId: number; status: string | null; completedAt: Date | null }, where: ProgressWhere) =>
  row.userId === where.userId &&
  row.lessonId === where.lessonId &&
  (!("completedAt" in where) || row.completedAt === null) &&
  (!where.OR || row.status !== "completed");

const learningProgress = {
  findUnique: vi.fn(
    async ({ where }: { where: { userId_lessonId: { userId: number; lessonId: number } } }) =>
      progressRows.get(
        keyFor(where.userId_lessonId.userId, where.userId_lessonId.lessonId)
      ) ?? null
  ),
  upsert: vi.fn(
    async ({
      where,
      create,
      update,
    }: {
      where: { userId_lessonId: { userId: number; lessonId: number } };
      create: ProgressRow;
      update: Partial<ProgressRow>;
    }) => {
      const key = keyFor(
        where.userId_lessonId.userId,
        where.userId_lessonId.lessonId
      );
      const existing = progressRows.get(key);
      if (existing) {
        Object.assign(existing, update);
        return existing;
      }
      const created = { ...create };
      progressRows.set(key, created);
      return created;
    }
  ),
  updateMany: vi.fn(async ({ where, data }: { where: ProgressWhere; data: Partial<ProgressRow> }) => {
    if (failStatusWrite && data.status === "completed") throw new Error("db blip");
    const hit = [...progressRows.values()].filter((r) => progressMatches(r, where));
    for (const r of hit) Object.assign(r, data);
    return { count: hit.length };
  }),
};

const learningEvent = {
  create: vi.fn(
    async ({ data }: { data: Omit<EventRow, "id" | "createdAt"> }) => {
      if (failEventCreation) throw new Error("event insert failed");
      const created = {
        id: events.length + 1,
        ...data,
        createdAt: new Date(Date.UTC(2026, 8, 13, 0, 0, events.length)),
      };
      events.push(created);
      return created;
    }
  ),
};

const transactionClient = { learningProgress, learningEvent };

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () =>
    sessionUserId ? { user: { id: sessionUserId } } : null
  ),
}));

vi.mock("@/lib/db", () => ({
  db: {
    ...transactionClient,
    $transaction: vi.fn(
      async (callback: (tx: typeof transactionClient) => unknown) => {
        const progressSnapshot = new Map(
          [...progressRows].map(([key, value]) => [key, { ...value }])
        );
        const eventCount = events.length;
        try {
          return await callback(transactionClient);
        } catch (error) {
          progressRows.clear();
          for (const [key, value] of progressSnapshot) {
            progressRows.set(key, value);
          }
          events.length = eventCount;
          throw error;
        }
      }
    ),
  },
}));

const { PATCH } = await import("./route");

function updateProgress(body: Record<string, unknown>) {
  return PATCH(
    new NextRequest("http://localhost/api/lessons/7/progress", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "7" }) }
  );
}

describe("PATCH /api/lessons/[id]/progress learning events", () => {
  beforeEach(() => {
    progressRows.clear();
    events.length = 0;
    sessionUserId = "42";
    failEventCreation = false;
    failStatusWrite = false;
    vi.clearAllMocks();
  });

  it("keeps current progress and an ordered event trail in step", async () => {
    const actions = [
      { eventKind: "play", position: 0, status: "in_progress" },
      { eventKind: "pause", position: 12, status: "in_progress" },
      { eventKind: "resume", position: 12, status: "in_progress" },
      { eventKind: "complete", position: 90, status: "completed" },
    ];

    for (const action of actions) {
      const response = await updateProgress(action);
      expect(response.status).toBe(200);
    }

    expect(events.map(({ kind, playbackPosition }) => ({ kind, playbackPosition })))
      .toEqual([
        { kind: "play", playbackPosition: 0 },
        { kind: "pause", playbackPosition: 12 },
        { kind: "resume", playbackPosition: 12 },
        { kind: "complete", playbackPosition: 90 },
      ]);
    expect(events.every((event, index) =>
      index === 0 || event.createdAt >= events[index - 1].createdAt
    )).toBe(true);
    expect(progressRows.get("42:7")).toEqual(
      expect.objectContaining({
        status: "completed",
        lastPlaybackPosition: 90,
      })
    );
    expect(progressRows.size).toBe(1);
  });

  it("adds repeat listening events without replacing the first trail", async () => {
    await updateProgress({
      eventKind: "complete",
      position: 90,
      status: "completed",
    });
    const firstEvent = events[0];

    await updateProgress({
      eventKind: "play",
      position: 0,
      status: "in_progress",
    });

    expect(events).toHaveLength(2);
    expect(events[0]).toBe(firstEvent);
    expect(events[1]).toEqual(expect.objectContaining({ kind: "play" }));
  });

  it("rejects an unknown event kind without changing progress or events", async () => {
    const response = await updateProgress({
      eventKind: "rewind",
      position: 12,
      status: "in_progress",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid event kind" });
    expect(events).toHaveLength(0);
    expect(progressRows.size).toBe(0);
  });

  it("rejects an event without a session and creates no data", async () => {
    sessionUserId = null;

    const response = await updateProgress({
      eventKind: "play",
      position: 0,
      status: "in_progress",
    });

    expect(response.status).toBe(401);
    expect(events).toHaveLength(0);
    expect(progressRows.size).toBe(0);
  });

  it("preserves progress and logs identifying context when event recording fails", async () => {
    failEventCreation = true;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await updateProgress({
      eventKind: "play",
      position: 0,
      status: "in_progress",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(events).toHaveLength(0);
    expect(progressRows.get("42:7")).toEqual(
      expect.objectContaining({
        lastPlaybackPosition: 0,
        status: "in_progress",
      })
    );
    expect(progressRows.size).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to record learning event",
      expect.objectContaining({
        userId: 42,
        lessonId: 7,
        eventKind: "play",
        error: expect.any(Error),
      })
    );
    errorSpy.mockRestore();
  });

  it("rejects a body that is not valid JSON with 400 and writes nothing", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/lessons/7/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{not json",
      }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid JSON body" });
    expect(events).toHaveLength(0);
    expect(progressRows.size).toBe(0);
  });

  it.each(["null", "42", '"completed"', "[]"])(
    "rejects a JSON body that is not an object (%s) with 400",
    async (raw) => {
      const response = await PATCH(
        new NextRequest("http://localhost/api/lessons/7/progress", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: raw,
        }),
        { params: Promise.resolve({ id: "7" }) }
      );

      expect(response.status).toBe(400);
      expect(progressRows.size).toBe(0);
    }
  );

  it.each(["done", "COMPLETED", "", null, 1, true, { x: 1 }])(
    "rejects status %j that the app never sends, and writes nothing",
    async (status) => {
      const response = await updateProgress({ position: 5, status });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Invalid status" });
      expect(events).toHaveLength(0);
      expect(progressRows.size).toBe(0);
    }
  );

  it("still accepts both statuses the app sends, and a position-only update", async () => {
    expect((await updateProgress({ position: 3, status: "in_progress" })).status).toBe(200);
    expect((await updateProgress({ position: 90, status: "completed" })).status).toBe(200);
    expect((await updateProgress({ position: 91 })).status).toBe(200);
    expect(progressRows.get("42:7")).toEqual(
      expect.objectContaining({ status: "completed", lastPlaybackPosition: 91 })
    );
  });

  it("已完成的課，播放器之後送來的「進行中」不會把狀態蓋回去", async () => {
    await updateProgress({ eventKind: "complete", position: 90, status: "completed" });
    await updateProgress({ eventKind: "play", position: 5, status: "in_progress" });
    expect(progressRows.get("42:7")).toEqual(expect.objectContaining({ status: "completed", lastPlaybackPosition: 5 }));
  });

  it("完成時間只在第一次完成時寫入，之後再按完成不改", async () => {
    await updateProgress({ position: 90, status: "completed" });
    const first = progressRows.get("42:7")!.completedAt;
    expect(first).toBeInstanceOf(Date);
    progressRows.get("42:7")!.completedAt = new Date("2026-12-01T02:00:00Z");
    await updateProgress({ position: 90, status: "completed" });
    expect(progressRows.get("42:7")!.completedAt?.toISOString()).toBe("2026-12-01T02:00:00.000Z");
  });

  it("先聽到一半再完成：狀態改成已完成並記下完成時間", async () => {
    await updateProgress({ position: 30, status: "in_progress" });
    expect(progressRows.get("42:7")!.completedAt).toBeNull();
    await updateProgress({ position: 90, status: "completed" });
    expect(progressRows.get("42:7")).toEqual(expect.objectContaining({ status: "completed", completedAt: expect.any(Date) }));
  });

  it("不先讀再寫：狀態用條件式更新（已完成的不降級、完成時間是空的才寫），不讀舊資料來判斷", async () => {
    await updateProgress({ position: 90, status: "completed" });
    await updateProgress({ position: 5, status: "in_progress" });
    expect(learningProgress.findUnique).not.toHaveBeenCalled();
    const wheres = learningProgress.updateMany.mock.calls.map(([arg]) => arg.where);
    expect(wheres).toContainEqual({ userId: 42, lessonId: 7, completedAt: null });
    expect(wheres).toContainEqual({ userId: 42, lessonId: 7, OR: [{ status: null }, { status: { not: "completed" } }] });
  });

  it("按完成時，寫狀態那一步失敗：完成時間也不留下，不會停在「有完成時間但仍是進行中」", async () => {
    await updateProgress({ position: 30, status: "in_progress" });
    failStatusWrite = true;
    await expect(updateProgress({ position: 90, status: "completed" })).rejects.toThrow("db blip");
    expect(progressRows.get("42:7")).toEqual(expect.objectContaining({ status: "in_progress", completedAt: null, lastPlaybackPosition: 30 }));
  });

  it("preserves legacy position-only updates without creating an event", async () => {
    const response = await updateProgress({
      position: 37,
      status: "in_progress",
    });

    expect(response.status).toBe(200);
    expect(progressRows.get("42:7")).toEqual(
      expect.objectContaining({
        lastPlaybackPosition: 37,
        status: "in_progress",
      })
    );
    expect(events).toHaveLength(0);
  });
});
