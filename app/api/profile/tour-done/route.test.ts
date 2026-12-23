import { describe, it, expect, vi, beforeEach } from "vitest";

type FakeProfile = { userId: number; tourDone: boolean };

const profiles = new Map<number, FakeProfile>();
let sessionUserId: string | null = "42";

// Mirrors Prisma's behaviour: update() rejects with P2025 when the row is absent.
class NotFoundError extends Error {
  code = "P2025";
}

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => (sessionUserId ? { user: { id: sessionUserId } } : null)),
}));

vi.mock("@/lib/db", () => ({
  db: {
    profile: {
      update: vi.fn(async ({ where, data }: { where: { userId: number }; data: Partial<FakeProfile> }) => {
        const row = profiles.get(where.userId);
        if (!row) throw new NotFoundError("No record was found for an update.");
        Object.assign(row, data);
        return row;
      }),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { userId: number };
          create: FakeProfile;
          update: Partial<FakeProfile>;
        }) => {
          const row = profiles.get(where.userId);
          if (row) {
            Object.assign(row, update);
            return row;
          }
          const created = { ...create };
          profiles.set(where.userId, created);
          return created;
        }
      ),
    },
  },
}));

const { PATCH } = await import("./route");

describe("PATCH /api/profile/tour-done", () => {
  beforeEach(() => {
    profiles.clear();
    sessionUserId = "42";
  });

  // Fails while the route calls update() instead of upsert(): most users have no
  // profile row yet, so marking the tour done throws and the tour reappears forever.
  it("records the tour as done for a user who has no profile row yet", async () => {
    const res = await PATCH();

    expect(res.status).toBe(200);
    expect(profiles.get(42)?.tourDone).toBe(true);
  });

  it("records the tour as done for a user who already has a profile", async () => {
    profiles.set(42, { userId: 42, tourDone: false });

    const res = await PATCH();

    expect(res.status).toBe(200);
    expect(profiles.get(42)?.tourDone).toBe(true);
  });

  it("rejects an unauthenticated request", async () => {
    sessionUserId = null;

    const res = await PATCH();

    expect(res.status).toBe(401);
    expect(profiles.size).toBe(0);
  });
});
