import { describe, it, expect, vi, beforeEach } from "vitest";

type FakeRow = { key: string; count: number; windowEnd: Date };

const store = new Map<string, FakeRow>();

// Mirrors the single INSERT … ON CONFLICT statement in lib/rate-limit.ts.
// Template values arrive in order: key, windowEnd, now, now.
vi.mock("@/lib/db", () => ({
  db: {
    $queryRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: unknown[]) => {
      const [key, windowEnd, now] = values as [string, Date, Date];
      const existing = store.get(key);
      let row: FakeRow;
      if (!existing || existing.windowEnd <= now) {
        row = { key, count: 1, windowEnd };
      } else {
        row = { ...existing, count: existing.count + 1 };
      }
      store.set(key, row);
      return [{ count: row.count, window_end: row.windowEnd }];
    }),
  },
}));

const { db } = await import("@/lib/db");
const { checkRateLimit } = await import("@/lib/rate-limit");

describe("checkRateLimit", () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
  });

  it("allows the first request in a fresh window", async () => {
    const result = await checkRateLimit("k1", 3, 60);
    expect(result.ok).toBe(true);
  });

  it("allows requests up to the limit, then blocks", async () => {
    await checkRateLimit("k2", 2, 60);
    const second = await checkRateLimit("k2", 2, 60);
    const third = await checkRateLimit("k2", 2, 60);

    expect(second.ok).toBe(true);
    expect(third.ok).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
    expect(third.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("resets the count once the window has expired", async () => {
    await checkRateLimit("k3", 1, 60);
    const blocked = await checkRateLimit("k3", 1, 60);
    expect(blocked.ok).toBe(false);

    // Simulate time passing by forcing the stored window into the past.
    store.get("k3")!.windowEnd = new Date(Date.now() - 1000);

    const afterReset = await checkRateLimit("k3", 1, 60);
    expect(afterReset.ok).toBe(true);
  });

  it("tracks independent keys separately", async () => {
    await checkRateLimit("a", 1, 60);
    const blockedA = await checkRateLimit("a", 1, 60);
    const okB = await checkRateLimit("b", 1, 60);

    expect(blockedA.ok).toBe(false);
    expect(okB.ok).toBe(true);
  });

  it("does not extend the window when a call is blocked", async () => {
    await checkRateLimit("k4", 1, 60);
    const firstWindowEnd = store.get("k4")!.windowEnd.getTime();

    await checkRateLimit("k4", 1, 60);
    await checkRateLimit("k4", 1, 60);

    expect(store.get("k4")!.windowEnd.getTime()).toBe(firstWindowEnd);
  });

  it("increments and reads the count in a single statement", async () => {
    await checkRateLimit("k5", 3, 60);
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
