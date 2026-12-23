import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeProfile = {
  userId: number;
  researchConsentGranted: boolean | null;
  researchConsentAt: Date | null;
  researchConsentVersion: string | null;
};

let sessionUserId: string | null = "900";
let admin = true;
let writeError: Error | null = null;
const profiles = new Map<number, FakeProfile>();

const profileUpsert = vi.fn(async ({
  where,
  create,
  update,
}: {
  where: { userId: number };
  create: FakeProfile;
  update: Omit<FakeProfile, "userId">;
}) => {
  if (writeError) throw writeError;
  const current = profiles.get(where.userId);
  if (current) {
    Object.assign(current, update);
    return current;
  }
  profiles.set(where.userId, { ...create });
  return create;
});

const userFindUnique = vi.fn(async ({ where }: { where: { id: number } }) => ({
  id: where.id,
  isAdmin: admin,
}));

const userFindMany = vi.fn(async () => {
  const profile = profiles.get(101);
  if (!profile || profile.researchConsentGranted !== true) return [];
  return [{
    id: 101,
    userType: "general_public",
    caregiverType: "non_caregiver",
    profile: {
      city: "Taipei",
      careRelationship: null,
      careStage: null,
      experienceYears: null,
      role: null,
      workplace: null,
      ageBracket: null,
      gender: null,
      educationLevel: null,
      occupation: null,
      researchConsentGranted: profile.researchConsentGranted,
    },
    _count: { progress: 0 },
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    emailAddress: "user-101@example.com",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  }];
});

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => (sessionUserId ? { user: { id: sessionUserId } } : null)),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: userFindUnique,
      findMany: userFindMany,
    },
    profile: {
      upsert: profileUpsert,
    },
  },
}));

const { PATCH } = await import("./route");
const { GET: exportUsers } = await import("../../../export/users/route");

function withdrawalRequest(body: unknown = { granted: false }) {
  return new Request("http://localhost/api/admin/users/101/consent", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/admin/users/[id]/consent", () => {
  beforeEach(() => {
    sessionUserId = "900";
    admin = true;
    writeError = null;
    profiles.clear();
    profiles.set(101, {
      userId: 101,
      researchConsentGranted: true,
      researchConsentAt: new Date("2026-01-01T00:00:00.000Z"),
      researchConsentVersion: "earlier-version",
    });
    vi.clearAllMocks();
  });

  it("records an administrator withdrawal and omits the user from the next export", async () => {
    const oldTimestamp = profiles.get(101)!.researchConsentAt!;

    const response = await PATCH(withdrawalRequest(), {
      params: Promise.resolve({ id: "101" }),
    });

    expect(response.status).toBe(200);
    expect(profiles.get(101)).toMatchObject({
      researchConsentGranted: false,
      researchConsentVersion: "2026-07-v1",
    });
    expect(profiles.get(101)!.researchConsentAt).toBeInstanceOf(Date);
    expect(profiles.get(101)!.researchConsentAt!.getTime()).toBeGreaterThan(oldTimestamp.getTime());

    const exportResponse = await exportUsers();
    const csv = await exportResponse.text();
    expect(csv.split("\r\n")).toHaveLength(1);
    expect(csv).not.toContain('"101"');
  });

  it("rejects an ambiguous target user id without writing", async () => {
    const response = await PATCH(withdrawalRequest(), {
      params: Promise.resolve({ id: "101oops" }),
    });

    expect(response.status).toBe(400);
    expect(profileUpsert).not.toHaveBeenCalled();
    expect(profiles.get(101)?.researchConsentGranted).toBe(true);
  });

  it("refuses a non-administrator without changing any consent field", async () => {
    admin = false;
    const before = { ...profiles.get(101)! };

    const response = await PATCH(withdrawalRequest(), {
      params: Promise.resolve({ id: "101" }),
    });

    expect(response.status).toBe(403);
    expect(userFindUnique).toHaveBeenCalledWith({ where: { id: 900 } });
    expect(profileUpsert).not.toHaveBeenCalled();
    expect(profiles.get(101)).toEqual(before);
  });

  it("refuses an unauthenticated request without writing", async () => {
    sessionUserId = null;

    const response = await PATCH(withdrawalRequest(), {
      params: Promise.resolve({ id: "101" }),
    });

    expect(response.status).toBe(401);
    expect(userFindUnique).not.toHaveBeenCalled();
    expect(profileUpsert).not.toHaveBeenCalled();
    expect(profiles.get(101)?.researchConsentGranted).toBe(true);
  });

  it("logs the actor, target user, and error when recording a withdrawal fails", async () => {
    writeError = new Error("database unavailable");
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const response = await PATCH(withdrawalRequest(), {
        params: Promise.resolve({ id: "101" }),
      });

      expect(response.status).toBe(500);
      expect(errorLog).toHaveBeenCalledWith(
        "Failed to update research consent",
        {
          adminUserId: 900,
          targetUserId: 101,
          error: writeError,
        }
      );
      expect(profiles.get(101)?.researchConsentGranted).toBe(true);
    } finally {
      errorLog.mockRestore();
    }
  });
});
