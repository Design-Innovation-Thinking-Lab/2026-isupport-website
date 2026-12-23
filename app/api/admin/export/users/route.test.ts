import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeExportUser = {
  id: number;
  userType: string | null;
  caregiverType: string | null;
  profile?: {
    city: string;
    careRelationship: null;
    careStage: null;
    experienceYears: null;
    role: null;
    workplace: null;
    ageBracket: null;
    gender: null;
    educationLevel: null;
    occupation: null;
    researchConsentGranted: boolean | null;
  };
  _count: { progress: number };
  emailVerifiedAt: Date | null;
  emailAddress: string;
  createdAt: Date;
};

const users: FakeExportUser[] = [];

const findMany = vi.fn(async (args?: {
  where?: { profile?: { is?: { researchConsentGranted?: boolean } } };
}) => {
  if (args?.where?.profile?.is?.researchConsentGranted === true) {
    return users.filter((user) => user.profile?.researchConsentGranted === true);
  }
  return users;
});

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "900" } })),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(async () => ({ id: 900, isAdmin: true })),
      findMany,
    },
  },
}));

const { GET } = await import("./route");

function fakeUser(
  id: number,
  city: string,
  researchConsentGranted: boolean | null
): FakeExportUser {
  return {
    id,
    userType: "general_public",
    caregiverType: "non_caregiver",
    profile: {
      city,
      careRelationship: null,
      careStage: null,
      experienceYears: null,
      role: null,
      workplace: null,
      ageBracket: null,
      gender: null,
      educationLevel: null,
      occupation: null,
      researchConsentGranted,
    },
    _count: { progress: 0 },
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    emailAddress: `user-${id}@example.com`,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

describe("GET /api/admin/export/users", () => {
  beforeEach(() => {
    users.length = 0;
    vi.clearAllMocks();
  });

  it("exports only the granted user from granted, declined, and unanswered users", async () => {
    users.push(
      fakeUser(101, "Taipei", true),
      fakeUser(102, "Tainan", false),
      fakeUser(103, "Hualien", null)
    );

    const response = await GET();
    const csv = await response.text();

    expect(response.status).toBe(200);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain('"101"');
    expect(csv).toContain('"Taipei"');
    expect(csv).not.toContain('"102"');
    expect(csv).not.toContain('"Tainan"');
    expect(csv).not.toContain('"103"');
    expect(csv).not.toContain('"Hualien"');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile: { is: { researchConsentGranted: true } } },
      })
    );
  });

  it("omits a user whose consent state cannot be read", async () => {
    const undeterminable = fakeUser(104, "UnknownConsent", null);
    delete undeterminable.profile;
    users.push(undeterminable);

    const response = await GET();
    const csv = await response.text();

    expect(response.status).toBe(200);
    expect(csv.split("\r\n")).toHaveLength(1);
    expect(csv).not.toContain('"104"');
    expect(csv).not.toContain('"UnknownConsent"');
  });
});
