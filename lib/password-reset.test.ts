import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  findToken: vi.fn(),
  createToken: vi.fn(),
  updateToken: vi.fn(),
  updateManyToken: vi.fn(),
  updateUser: vi.fn(),
  transaction: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.findUser,
      update: mocks.updateUser,
    },
    passwordResetToken: {
      findFirst: mocks.findToken,
      create: mocks.createToken,
      update: mocks.updateToken,
      updateMany: mocks.updateManyToken,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/mailer", () => ({
  sendPasswordResetEmail: mocks.sendPasswordResetEmail,
}));

const { completePasswordReset, issuePasswordReset, peekPasswordResetToken } = await import("./password-reset");

const verifiedAt = new Date("2026-08-01T00:00:00.000Z");

function resetRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 91,
    userId: 42,
    tokenDigest: "stored-digest",
    expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    usedAt: null,
    createdAt: new Date("2026-09-15T00:00:00.000Z"),
    user: { emailVerifiedAt: null },
    ...overrides,
  };
}

function expectTokenLookupToBeReadOnly() {
  expect(mocks.createToken).not.toHaveBeenCalled();
  expect(mocks.updateToken).not.toHaveBeenCalled();
  expect(mocks.updateManyToken).not.toHaveBeenCalled();
  expect(mocks.updateUser).not.toHaveBeenCalled();
  expect(mocks.transaction).not.toHaveBeenCalled();
}

describe("peekPasswordResetToken", () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(() => vi.restoreAllMocks());

  it("returns invalid for an unrecognized token without writing data", async () => {
    mocks.findToken.mockResolvedValue(null);

    await expect(peekPasswordResetToken("missing-token"))
      .resolves.toEqual({ status: "invalid" });

    expectTokenLookupToBeReadOnly();
  });

  it("returns used before expiry without writing data", async () => {
    mocks.findToken.mockResolvedValue(resetRecord({
      usedAt: new Date("2026-09-15T01:00:00.000Z"),
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    }));

    await expect(peekPasswordResetToken("used-token"))
      .resolves.toEqual({ status: "used" });

    expectTokenLookupToBeReadOnly();
  });

  it("returns expired for an expired unused token without writing data", async () => {
    mocks.findToken.mockResolvedValue(resetRecord({
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    }));

    await expect(peekPasswordResetToken("expired-token"))
      .resolves.toEqual({ status: "expired" });

    expectTokenLookupToBeReadOnly();
  });

  it("returns valid for a current unused token without writing data", async () => {
    mocks.findToken.mockResolvedValue(resetRecord());

    await expect(peekPasswordResetToken("valid-token"))
      .resolves.toEqual({ status: "valid" });

    expectTokenLookupToBeReadOnly();
  });
});

describe("completePasswordReset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateToken.mockResolvedValue({});
    mocks.updateManyToken.mockResolvedValue({ count: 1 });
    mocks.updateUser.mockResolvedValue({});
    mocks.transaction.mockImplementation(async (run) =>
      run({
        passwordResetToken: {
          update: mocks.updateToken,
          updateMany: mocks.updateManyToken,
        },
        user: { update: mocks.updateUser },
      })
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it("rejects an unrecognized token without changing a password or token", async () => {
    mocks.findToken.mockResolvedValue(null);

    await expect(completePasswordReset("missing-token", "new-password"))
      .resolves.toEqual({ status: "invalid" });

    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.updateManyToken).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a used token before considering expiry or password validity", async () => {
    mocks.findToken.mockResolvedValue(resetRecord({
      usedAt: new Date("2026-09-15T01:00:00.000Z"),
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    }));

    await expect(completePasswordReset("used-token", "short"))
      .resolves.toEqual({ status: "used" });

    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.updateManyToken).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects an expired token before considering password validity", async () => {
    mocks.findToken.mockResolvedValue(resetRecord({
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    }));

    await expect(completePasswordReset("expired-token", "short"))
      .resolves.toEqual({ status: "expired" });

    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.updateManyToken).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a short password without consuming a valid token", async () => {
    mocks.findToken.mockResolvedValue(resetRecord());

    await expect(completePasswordReset("valid-token", "1234567"))
      .resolves.toEqual({ status: "invalid_password" });

    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.updateManyToken).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("hashes the new password at cost 12 and verifies an unverified address in one transaction", async () => {
    mocks.findToken.mockResolvedValue(resetRecord());

    await expect(completePasswordReset("valid-token", "new-password"))
      .resolves.toEqual({ status: "success" });

    const passwordDigest = mocks.updateUser.mock.calls[0][0].data.passwordDigest;
    expect(passwordDigest).toMatch(/^\$2[aby]\$12\$/);
    expect(passwordDigest).not.toBe("new-password");
    await expect(bcrypt.compare("new-password", passwordDigest)).resolves.toBe(true);
    await expect(bcrypt.compare("old-password", passwordDigest)).resolves.toBe(false);
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: 42 },
      data: {
        passwordDigest,
        emailVerifiedAt: expect.any(Date),
      },
    });
    expect(mocks.updateManyToken).toHaveBeenCalledWith({
      where: { id: 91, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it("keeps an existing email verification timestamp unchanged", async () => {
    mocks.findToken.mockResolvedValue(resetRecord({
      user: { emailVerifiedAt: verifiedAt },
    }));

    await expect(completePasswordReset("valid-token", "new-password"))
      .resolves.toEqual({ status: "success" });

    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: 42 },
      data: { passwordDigest: expect.stringMatching(/^\$2[aby]\$12\$/) },
    });
  });

  it("returns used on a second attempt with the same successfully consumed token", async () => {
    const record = resetRecord();
    mocks.findToken.mockImplementation(async () => record);
    mocks.updateManyToken.mockImplementation(async ({ where, data }) => {
      if (record.usedAt !== null) return { count: 0 };
      record.usedAt = data.usedAt;
      return { count: where.usedAt === null ? 1 : 0 };
    });

    await expect(completePasswordReset("one-use-token", "first-password"))
      .resolves.toEqual({ status: "success" });
    await expect(completePasswordReset("one-use-token", "second-password"))
      .resolves.toEqual({ status: "used" });

    expect(mocks.updateUser).toHaveBeenCalledTimes(1);
    expect(mocks.updateManyToken).toHaveBeenCalledTimes(1);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it("sets only one password when the same link is submitted twice at once", async () => {
    // Both calls read the token before either writes, so the pre-check cannot
    // separate them; the conditional claim has to.
    mocks.findToken.mockResolvedValue(resetRecord());
    let claimedOnce = false;
    mocks.updateManyToken.mockImplementation(async () => {
      if (claimedOnce) return { count: 0 };
      claimedOnce = true;
      return { count: 1 };
    });

    const results = await Promise.all([
      completePasswordReset("same-token", "first-password"),
      completePasswordReset("same-token", "second-password"),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(["success", "used"]);
    expect(mocks.updateUser).toHaveBeenCalledTimes(1);
  });
});

describe("issuePasswordReset", () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(() => vi.restoreAllMocks());

  it("does not create a reset token or send email for a LINE-only account", async () => {
    mocks.findUser.mockResolvedValue({
      id: 43,
      emailAddress: "line-only@example.com",
      passwordDigest: null,
      lineId: "U1234567890",
    });

    await issuePasswordReset("line-only@example.com", "http://localhost");

    expect(mocks.createToken).not.toHaveBeenCalled();
    expect(mocks.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("looks up and emails the normalized address when called with different case", async () => {
    mocks.findUser.mockResolvedValue({
      id: 44,
      emailAddress: "registered@example.com",
      passwordDigest: "stored-password-digest",
      lineId: null,
    });
    mocks.createToken.mockResolvedValue({});

    await issuePasswordReset("  Registered@Example.COM ", "http://localhost");

    expect(mocks.findUser).toHaveBeenCalledWith({
      where: { emailAddress: "registered@example.com" },
    });
    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith(
      "registered@example.com",
      expect.stringContaining("http://localhost/reset-password/")
    );
  });
});
