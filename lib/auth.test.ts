import { beforeEach, describe, expect, it, vi } from "vitest";

type DbUser = {
  id: number;
  emailAddress: string | null;
  passwordDigest: string | null;
  lineId: string | null;
  lineDisplayName?: string | null;
  emailVerifiedAt: Date | null;
  isAdmin: boolean | null;
  userType: string | null;
};

// LINE 是 OIDC provider，signIn callback 收到的 profile 是 ID token claims：名稱在 `name`。
type SignInInput = {
  user: { id?: string };
  account: { provider: string; providerAccountId: string } | null;
  profile?: { email?: string; name?: string; displayName?: string };
};

const mocks = vi.hoisted(() => {
  const findUnique = vi.fn();
  const create = vi.fn();
  const update = vi.fn();
  const findLearningProgress = vi.fn();
  const compare = vi.fn();
  const checkRateLimit = vi.fn();
  const otpFindFirst = vi.fn();
  const otpUpdateMany = vi.fn();
  const otpUpdate = vi.fn();
  const loginEventCreate = vi.fn();
  const credentialsProviders: Array<{
    id?: string;
    authorize: (credentials: Record<string, unknown>) => Promise<unknown>;
  }> = [];

  return {
    config: undefined as
      | {
          callbacks: { signIn: (input: SignInInput) => Promise<boolean> };
          events: {
            signIn: (input: {
              user: { id?: string };
              account: { provider: string; providerAccountId: string } | null;
            }) => Promise<void>;
          };
        }
      | undefined,
    loginEventCreate,
    findUnique,
    create,
    update,
    findLearningProgress,
    compare,
    checkRateLimit,
    otpFindFirst,
    otpUpdateMany,
    otpUpdate,
    credentialsProviders,
  };
});

vi.mock("next-auth", () => ({
  default: vi.fn((config) => {
    mocks.config = config;
    return {
      handlers: {},
      auth: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
    };
  }),
  // Stand-in for the real error class: lib/auth.ts subclasses it and the tests
  // only read the `code` the subclass sets.
  CredentialsSignin: class CredentialsSignin extends Error {
    code = "credentials";
  },
}));

vi.mock("next-auth/providers/credentials", () => ({
  default: vi.fn((config) => {
    mocks.credentialsProviders.push(config);
    return config;
  }),
}));

vi.mock("bcryptjs", () => ({
  default: { compare: mocks.compare },
}));

vi.mock("./rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

vi.mock("./db", () => ({
  db: {
    user: {
      findUnique: mocks.findUnique,
      create: mocks.create,
      update: mocks.update,
    },
    learningProgress: {
      findMany: mocks.findLearningProgress,
    },
    otpCode: {
      findFirst: mocks.otpFindFirst,
      updateMany: mocks.otpUpdateMany,
      update: mocks.otpUpdate,
    },
    loginEvent: {
      create: mocks.loginEventCreate,
    },
  },
}));

const { db } = await import("./db");
await import("./auth");

function lineSignIn(profile?: SignInInput["profile"]) {
  const user: SignInInput["user"] = {};
  const result = mocks.config!.callbacks.signIn({
    user,
    account: { provider: "line", providerAccountId: "line-new" },
    profile,
  });

  return { result, user };
}

describe("LINE sign-in account lookup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
  });

  it("reuses an existing LINE user without changing or creating a record", async () => {
    const existing: DbUser = {
      id: 41,
      emailAddress: "line@example.com",
      passwordDigest: null,
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: "caregiver",
    };
    mocks.findUnique.mockResolvedValueOnce(existing);

    const { result, user } = lineSignIn({
      email: existing.emailAddress!,
      displayName: "LINE User",
    });

    await expect(result).resolves.toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledTimes(1);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { lineId: "line-new" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(user.id).toBe("41");
  });

  it("creates a new LINE user directly when the provider supplies no email", async () => {
    const created: DbUser = {
      id: 42,
      emailAddress: null,
      passwordDigest: null,
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-09-15T00:00:00.000Z"),
      isAdmin: false,
      userType: null,
    };
    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce(created);

    const { result, user } = lineSignIn({ displayName: "New LINE User" });

    await expect(result).resolves.toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        lineId: "line-new",
        emailAddress: undefined,
        emailVerifiedAt: expect.any(Date),
      },
    });
    expect(user.id).toBe("42");
  });

  it("checks an available LINE email before creating a new record", async () => {
    const created: DbUser = {
      id: 43,
      emailAddress: "new@example.com",
      passwordDigest: null,
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-09-15T00:00:00.000Z"),
      isAdmin: false,
      userType: null,
    };
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce(created);

    const { result } = lineSignIn({ email: "new@example.com" });

    await expect(result).resolves.toBe(true);
    expect(mocks.findUnique).toHaveBeenNthCalledWith(1, {
      where: { lineId: "line-new" },
    });
    expect(mocks.findUnique).toHaveBeenNthCalledWith(2, {
      where: { emailAddress: "new@example.com" },
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        lineId: "line-new",
        emailAddress: "new@example.com",
        emailVerifiedAt: expect.any(Date),
      },
    });
  });

  it("links a verified email record by changing only its LINE identifier", async () => {
    const verifiedAt = new Date("2026-01-01T00:00:00.000Z");
    const existing: DbUser = {
      id: 51,
      emailAddress: "verified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: verifiedAt,
      isAdmin: true,
      userType: "professional",
    };
    const linked = { ...existing, lineId: "line-new" };
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    mocks.update.mockResolvedValueOnce(linked);

    const { result, user } = lineSignIn({ email: existing.emailAddress! });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 51 },
      data: { lineId: "line-new" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(user.id).toBe("51");
    expect(linked).toEqual({
      ...existing,
      lineId: "line-new",
      emailAddress: "verified@example.com",
      passwordDigest: "existing-password-digest",
      emailVerifiedAt: verifiedAt,
      userType: "professional",
    });
  });

  it("preserves learning progress under the existing user ID after linking", async () => {
    const existing: DbUser = {
      id: 51,
      emailAddress: "verified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: "caregiver",
    };
    const linked = { ...existing, lineId: "line-new" };
    const progressRecords = [
      {
        id: 501,
        userId: 51,
        lessonId: 7,
        status: "in_progress",
        lastPlaybackPosition: 120,
      },
    ];
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    mocks.update.mockResolvedValueOnce(linked);
    mocks.findLearningProgress
      .mockResolvedValueOnce(progressRecords)
      .mockResolvedValueOnce(progressRecords);

    const progressBefore = await db.learningProgress.findMany({
      where: { userId: 51 },
    });
    const { result, user } = lineSignIn({ email: existing.emailAddress! });
    await expect(result).resolves.toBe(true);
    const progressAfter = await db.learningProgress.findMany({
      where: { userId: 51 },
    });

    expect(user.id).toBe("51");
    expect(progressBefore).toEqual(progressRecords);
    expect(progressAfter).toEqual(progressRecords);
    expect(mocks.findLearningProgress).toHaveBeenNthCalledWith(1, {
      where: { userId: 51 },
    });
    expect(mocks.findLearningProgress).toHaveBeenNthCalledWith(2, {
      where: { userId: 51 },
    });
  });

  it("keeps an unverified email record unchanged and creates a LINE-only record", async () => {
    const existing: DbUser = {
      id: 61,
      emailAddress: "unverified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: null,
      isAdmin: false,
      userType: "caregiver",
    };
    const created: DbUser = {
      id: 62,
      emailAddress: null,
      passwordDigest: null,
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-09-15T00:00:00.000Z"),
      isAdmin: false,
      userType: null,
    };
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    mocks.create.mockResolvedValueOnce(created);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result, user } = lineSignIn({ email: existing.emailAddress! });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        lineId: "line-new",
        emailAddress: undefined,
        emailVerifiedAt: expect.any(Date),
      },
    });
    expect(warnSpy).toHaveBeenCalledWith("LINE account linking blocked", {
      reason: "email_not_verified",
      existingUserId: 61,
    });
    expect(user.id).toBe("62");
    expect(existing).toEqual({
      id: 61,
      emailAddress: "unverified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: null,
      isAdmin: false,
      userType: "caregiver",
    });
    warnSpy.mockRestore();
  });

  it("logs and rethrows a verified-account linking failure", async () => {
    const existing: DbUser = {
      id: 71,
      emailAddress: "verified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: "caregiver",
    };
    const failure = new Error("update failed");
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    mocks.update.mockRejectedValueOnce(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { result } = lineSignIn({ email: existing.emailAddress! });

    await expect(result).rejects.toBe(failure);
    expect(errorSpy).toHaveBeenCalledWith("LINE account linking failed", {
      existingUserId: 71,
      error: failure,
    });
    expect(mocks.create).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe("LINE display name is stored for the admin to recognise people", () => {
  const existing = (overrides: Partial<DbUser> = {}): DbUser => ({
    id: 41,
    emailAddress: null,
    passwordDigest: null,
    lineId: "line-new",
    lineDisplayName: null,
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    isAdmin: false,
    userType: null,
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
  });

  it("saves the name from the ID token `name` claim when a new LINE user is created", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce(existing({ id: 42, lineDisplayName: "小美" }));

    const { result } = lineSignIn({ name: "  小美 " });

    await expect(result).resolves.toBe(true);
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        lineId: "line-new",
        emailAddress: undefined,
        emailVerifiedAt: expect.any(Date),
        lineDisplayName: "小美",
      },
    });
  });

  it("does not read the old `displayName` key, which LINE never sends", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce(existing({ id: 42 }));

    const { result } = lineSignIn({ displayName: "Wrong Key" });

    await expect(result).resolves.toBe(true);
    const data = mocks.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty("lineDisplayName");
  });

  it("updates the stored name when an existing LINE user has changed it in LINE", async () => {
    mocks.findUnique.mockResolvedValueOnce(existing({ lineDisplayName: "舊名字" }));
    mocks.update.mockResolvedValueOnce({});

    const { result, user } = lineSignIn({ name: "新名字" });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 41 },
      data: { lineDisplayName: "新名字" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(user.id).toBe("41");
  });

  it("fills in the name for an existing LINE user who has none stored yet", async () => {
    mocks.findUnique.mockResolvedValueOnce(existing({ lineDisplayName: null }));
    mocks.update.mockResolvedValueOnce({});

    const { result } = lineSignIn({ name: "小美" });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 41 },
      data: { lineDisplayName: "小美" },
    });
  });

  it("does not write when the name is unchanged", async () => {
    mocks.findUnique.mockResolvedValueOnce(existing({ lineDisplayName: "小美" }));

    const { result } = lineSignIn({ name: "小美" });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["only spaces", "   "],
  ])("keeps the stored name when the new name is %s", async (_label, name) => {
    mocks.findUnique.mockResolvedValueOnce(existing({ lineDisplayName: "小美" }));

    const { result, user } = lineSignIn({ name });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(user.id).toBe("41");
  });

  it("writes the name in the same update that links LINE to a verified email account", async () => {
    const verified = existing({
      id: 51,
      emailAddress: "verified@example.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
    });
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(verified);
    mocks.update.mockResolvedValueOnce({ ...verified, lineId: "line-new", lineDisplayName: "小美" });

    const { result, user } = lineSignIn({ email: "verified@example.com", name: "小美" });

    await expect(result).resolves.toBe(true);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 51 },
      data: { lineId: "line-new", lineDisplayName: "小美" },
    });
    expect(user.id).toBe("51");
  });

  it("still signs the user in and logs when saving the name fails", async () => {
    mocks.findUnique.mockResolvedValueOnce(existing({ lineDisplayName: "舊名字" }));
    const failure = new Error("db down");
    mocks.update.mockRejectedValueOnce(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { result, user } = lineSignIn({ name: "新名字" });

    await expect(result).resolves.toBe(true);
    expect(errorSpy).toHaveBeenCalledWith("Failed to update LINE display name", {
      userId: 41,
      error: failure,
    });
    expect(user.id).toBe("41");
    errorSpy.mockRestore();
  });
});

describe("linked LINE and email sign-in identity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
  });

  it("returns the same database ID through LINE and the unchanged email password path", async () => {
    const linked: DbUser = {
      id: 81,
      emailAddress: "linked@example.com",
      passwordDigest: "stored-password-digest",
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: "caregiver",
    };
    mocks.findUnique.mockResolvedValueOnce(linked).mockResolvedValueOnce(linked);
    mocks.compare.mockResolvedValueOnce(true);

    const { result: lineResult, user: lineUser } = lineSignIn({
      email: linked.emailAddress!,
    });
    await expect(lineResult).resolves.toBe(true);

    const emailProvider = mocks.credentialsProviders.find(
      (provider) => provider.id === "credentials"
    )!;
    const emailUser = await emailProvider.authorize({
      email: linked.emailAddress!,
      password: "entered-password",
    });

    expect(mocks.findUnique).toHaveBeenNthCalledWith(2, {
      where: { emailAddress: "linked@example.com" },
    });
    expect(mocks.compare).toHaveBeenCalledWith(
      "entered-password",
      "stored-password-digest"
    );
    expect(emailUser).toEqual({
      id: "81",
      email: "linked@example.com",
      isAdmin: false,
    });
    expect(lineUser.id).toBe("81");
    expect(lineUser.id).toBe((emailUser as { id: string }).id);
  });
});

describe("LINE sign-in email normalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
  });

  it("links the LINE identifier to a verified account regardless of email case", async () => {
    const existing: DbUser = {
      id: 91,
      emailAddress: "abc@gmail.com",
      passwordDigest: "existing-password-digest",
      lineId: null,
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: null,
    };
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    mocks.update.mockResolvedValueOnce({ ...existing, lineId: "line-new" });

    const { result, user } = lineSignIn({ email: "  Abc@Gmail.com " });

    await expect(result).resolves.toBe(true);
    expect(mocks.findUnique).toHaveBeenNthCalledWith(2, {
      where: { emailAddress: "abc@gmail.com" },
    });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 91 },
      data: { lineId: "line-new" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(user.id).toBe("91");
  });

  it("stores a new LINE user's email in normalized form", async () => {
    mocks.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce({
      id: 92,
      emailAddress: "new@example.com",
      lineId: "line-new",
      isAdmin: false,
    });

    const { result } = lineSignIn({ email: "New@Example.COM" });

    await expect(result).resolves.toBe(true);
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        lineId: "line-new",
        emailAddress: "new@example.com",
        emailVerifiedAt: expect.any(Date),
      },
    });
  });
});

describe("email/password sign-in", () => {
  const verifiedAt = new Date("2026-01-01T00:00:00.000Z");

  function dbUserRecord(overrides: Partial<DbUser> = {}): DbUser {
    return {
      id: 101,
      emailAddress: "abc@gmail.com",
      passwordDigest: "stored-password-digest",
      lineId: null,
      emailVerifiedAt: verifiedAt,
      isAdmin: false,
      userType: null,
      ...overrides,
    };
  }

  function authorize(credentials: Record<string, unknown>) {
    const provider = mocks.credentialsProviders.find(
      (candidate) => candidate.id === "credentials"
    )!;
    return provider.authorize(credentials);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
  });

  it("signs in a verified account that entered the correct password", async () => {
    mocks.findUnique.mockResolvedValueOnce(dbUserRecord());
    mocks.compare.mockResolvedValueOnce(true);

    await expect(
      authorize({ email: "abc@gmail.com", password: "right-password" })
    ).resolves.toEqual({ id: "101", email: "abc@gmail.com", isAdmin: false });
  });

  it("rejects an unverified account with the correct password using the email_not_verified code", async () => {
    mocks.findUnique.mockResolvedValueOnce(dbUserRecord({ emailVerifiedAt: null }));
    mocks.compare.mockResolvedValueOnce(true);

    const failure = await authorize({
      email: "abc@gmail.com",
      password: "right-password",
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as { code?: string }).code).toBe("email_not_verified");
  });

  it("returns null for an unverified account with the wrong password", async () => {
    mocks.findUnique.mockResolvedValueOnce(dbUserRecord({ emailVerifiedAt: null }));
    mocks.compare.mockResolvedValueOnce(false);

    await expect(
      authorize({ email: "abc@gmail.com", password: "wrong-password" })
    ).resolves.toBeNull();
  });

  it("returns null when no account has the email", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);

    await expect(
      authorize({ email: "missing@example.com", password: "any-password" })
    ).resolves.toBeNull();
  });

  it("still runs bcrypt.compare against a fixed cost-12 hash when no account has the email", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);

    await expect(
      authorize({ email: "missing@example.com", password: "any-password" })
    ).resolves.toBeNull();

    expect(mocks.compare).toHaveBeenCalledOnce();
    const [plain, hash] = mocks.compare.mock.calls[0];
    expect(plain).toBe("any-password");
    expect(hash).toMatch(/^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/);
  });

  it("still runs bcrypt.compare against the fixed hash for an account without a password", async () => {
    mocks.findUnique.mockResolvedValueOnce(dbUserRecord({ passwordDigest: null, lineId: "U1" }));

    await expect(
      authorize({ email: "abc@gmail.com", password: "any-password" })
    ).resolves.toBeNull();

    expect(mocks.compare).toHaveBeenCalledOnce();
    expect(mocks.compare.mock.calls[0][1]).toMatch(/^\$2[aby]\$12\$/);
    expect(mocks.compare.mock.calls[0][1]).not.toBe("stored-password-digest");
  });

  it("looks up and rate-limits the normalized email", async () => {
    mocks.findUnique.mockResolvedValueOnce(dbUserRecord());
    mocks.compare.mockResolvedValueOnce(true);

    await expect(
      authorize({ email: " ABC@gmail.com ", password: "right-password" })
    ).resolves.toEqual({ id: "101", email: "abc@gmail.com", isAdmin: false });

    expect(mocks.checkRateLimit).toHaveBeenCalledWith("login:abc@gmail.com", 10, 15 * 60);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { emailAddress: "abc@gmail.com" },
    });
  });
});

describe("phone OTP sign-in", () => {
  function authorize(credentials: Record<string, unknown>) {
    const provider = mocks.credentialsProviders.find((candidate) => candidate.id === "phone")!;
    return provider.authorize(credentials);
  }

  // A one-row stand-in for the otp_codes table whose updateMany is atomic
  // (checks `used: false` and flips it in one step), like a real conditional UPDATE.
  let otpRow: { id: number; code: string; used: boolean };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.otpFindFirst.mockReset();
    mocks.otpUpdateMany.mockReset();
    mocks.otpUpdate.mockReset();
    mocks.findUnique.mockReset();
    mocks.compare.mockReset();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
    mocks.compare.mockResolvedValue(true);
    otpRow = { id: 9, code: "hashed-code", used: false };
    // Every caller reads the row as still unused (the race window), as two
    // simultaneous requests would before either one writes.
    mocks.otpFindFirst.mockImplementation(async () => ({ ...otpRow, used: false }));
    mocks.otpUpdateMany.mockImplementation(
      async ({ where, data }: { where: { id: number; used: boolean }; data: { used: boolean } }) => {
        if (otpRow.id === where.id && otpRow.used === where.used) {
          otpRow.used = data.used;
          return { count: 1 };
        }
        return { count: 0 };
      }
    );
    // A plain update (the old, non-atomic way) overwrites without checking `used`.
    mocks.otpUpdate.mockImplementation(async ({ data }: { data: { used: boolean } }) => {
      otpRow.used = data.used;
      return otpRow;
    });
    mocks.findUnique.mockResolvedValue({ id: 55, isAdmin: false });
  });

  it("signs in once with a correct, unused code and marks it used with a conditional update", async () => {
    await expect(authorize({ phone: "0912345678", code: "123456" })).resolves.toEqual({
      id: "55",
      isAdmin: false,
    });

    expect(otpRow.used).toBe(true);
    expect(mocks.otpUpdateMany).toHaveBeenCalledWith({
      where: { id: 9, used: false, expiresAt: { gt: expect.any(Date) } },
      data: { used: true },
    });
  });

  it("rejects the second use of the same code", async () => {
    await expect(authorize({ phone: "0912345678", code: "123456" })).resolves.not.toBeNull();
    // findFirst still hands back the row as unused here, as it would to a
    // request that read it before the first one wrote.
    await expect(authorize({ phone: "0912345678", code: "123456" })).resolves.toBeNull();
  });

  it("lets only one of two simultaneous logins with the same code succeed", async () => {
    const results = await Promise.all([
      authorize({ phone: "0912345678", code: "123456" }),
      authorize({ phone: "0912345678", code: "123456" }),
    ]);

    expect(results.filter((result) => result !== null)).toHaveLength(1);
    expect(results.filter((result) => result === null)).toHaveLength(1);
  });

  it("returns null and does not touch the code when the code is wrong", async () => {
    mocks.compare.mockResolvedValue(false);

    await expect(authorize({ phone: "0912345678", code: "000000" })).resolves.toBeNull();
    expect(mocks.otpUpdateMany).not.toHaveBeenCalled();
    expect(otpRow.used).toBe(false);
  });
});

describe("successful sign-ins are recorded", () => {
  const recordSignIn = (user: { id?: string }, provider: string | null) =>
    mocks.config!.events.signIn({
      user,
      account: provider ? { provider, providerAccountId: "x" } : null,
    });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({ ok: true });
    mocks.loginEventCreate.mockResolvedValue({ id: 1 });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    ["line", "line"],
    ["phone", "phone"],
    ["credentials", "email"],
  ])("provider %s is recorded as method %s", async (provider, method) => {
    await recordSignIn({ id: "41" }, provider);

    expect(mocks.loginEventCreate).toHaveBeenCalledTimes(1);
    expect(mocks.loginEventCreate).toHaveBeenCalledWith({ data: { userId: 41, method } });
  });

  it("records a LINE sign-in under the database ID, not the LINE ID", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      id: 52,
      emailAddress: null,
      passwordDigest: null,
      lineId: "line-new",
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      isAdmin: false,
      userType: null,
    } satisfies DbUser);

    // next-auth hands the same user object to callbacks.signIn and then to events.signIn
    const { result, user } = lineSignIn({ displayName: "Line User" });
    await result;
    await recordSignIn(user, "line");

    expect(mocks.loginEventCreate).toHaveBeenCalledWith({ data: { userId: 52, method: "line" } });
  });

  it("does not throw when writing the record fails, and logs it", async () => {
    mocks.loginEventCreate.mockRejectedValue(new Error("db down"));

    await expect(recordSignIn({ id: "41" }, "line")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("records nothing when there is no usable user ID or provider", async () => {
    await recordSignIn({}, "line");
    await recordSignIn({ id: "not-a-number" }, "credentials");
    await recordSignIn({ id: "41" }, null);

    expect(mocks.loginEventCreate).not.toHaveBeenCalled();
  });

  it("a wrong password never reaches the event: authorize returns null, so next-auth never fires signIn", async () => {
    const emailProvider = mocks.credentialsProviders.find((provider) => provider.id === "credentials")!;
    mocks.findUnique.mockResolvedValueOnce({
      id: 7,
      emailAddress: "a@example.com",
      passwordDigest: "digest",
      emailVerifiedAt: new Date(),
      isAdmin: false,
    });
    mocks.compare.mockResolvedValueOnce(false);

    await expect(emailProvider.authorize({ email: "a@example.com", password: "wrong" })).resolves.toBeNull();
    expect(mocks.loginEventCreate).not.toHaveBeenCalled();
  });
});
