import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: mocks.findUnique, findMany: mocks.findMany, updateMany: mocks.updateMany } },
}));
vi.mock("@/lib/mailer", () => ({ sendSetPasswordEmail: mocks.send }));

const { checkSetPasswordLink, completeSetPassword, createSetPasswordToken, requestSetPassword } =
  await import("./set-password");

type Account = { id: number; emailAddress: string | null; passwordDigest: string | null };
let accounts: Account[];

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret");
  vi.stubEnv("NEXTAUTH_URL", "https://site.test");
  vi.stubEnv("AUTH_URL", undefined);
  accounts = [{ id: 7, emailAddress: null, passwordDigest: null }];
  mocks.findUnique.mockReset().mockImplementation(async ({ where }) =>
    accounts.find((a) => a.id === where.id) ?? null
  );
  // Like ILIKE: ignores case and treats "_" as "any one character".
  mocks.findMany.mockReset().mockImplementation(async ({ where }) => {
    expect(where.emailAddress.mode).toBe("insensitive");
    const pattern = where.emailAddress.equals.replace(/[.+]/g, "\\$&").replaceAll("_", ".");
    const like = new RegExp(`^${pattern}$`, "i");
    return accounts.filter((a) => a.id !== where.id.not && a.emailAddress && like.test(a.emailAddress));
  });
  mocks.updateMany.mockReset().mockResolvedValue({ count: 1 });
  mocks.send.mockReset().mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("requestSetPassword", () => {
  it("sends a link to the normalized address and writes nothing to the account", async () => {
    const result = await requestSetPassword(7, " New@Example.com ");
    expect(result.status).toBe("sent");
    const [to, url] = mocks.send.mock.calls[0];
    expect(to).toBe("new@example.com");
    expect(new URL(url).origin).toBe("https://site.test");
    const token = new URL(url).pathname.replace("/set-password/", "");
    await expect(checkSetPasswordLink(token, 7)).resolves.toEqual({
      status: "valid",
      email: "new@example.com",
    });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an address used by another account", async () => {
    accounts.push({ id: 8, emailAddress: "taken@example.com", passwordDigest: null });
    const result = await requestSetPassword(7, "taken@example.com");
    expect(result.status).toBe("email_taken");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("rejects an address another account stored in mixed case", async () => {
    accounts.push({ id: 8, emailAddress: "Taken@Example.com", passwordDigest: null });
    expect((await requestSetPassword(7, "taken@example.com")).status).toBe("email_taken");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("does not confuse an address with a similar one", async () => {
    accounts.push({ id: 8, emailAddress: "axb@example.com", passwordDigest: null });
    expect((await requestSetPassword(7, "a_b@example.com")).status).toBe("sent");
  });

  it("falls back to AUTH_URL for the link", async () => {
    vi.stubEnv("NEXTAUTH_URL", "");
    vi.stubEnv("AUTH_URL", "https://auth.test/api/auth");
    expect((await requestSetPassword(7, "new@example.com")).status).toBe("sent");
    expect(new URL(mocks.send.mock.calls[0][1]).origin).toBe("https://auth.test");
  });

  it.each([undefined, "", "not a url", "javascript:alert(1)"])(
    "sends nothing when the site address is %j",
    async (value) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubEnv("NEXTAUTH_URL", value);
      expect((await requestSetPassword(7, "new@example.com")).status).toBe("send_failed");
      expect(mocks.send).not.toHaveBeenCalled();
    }
  );

  it("rejects an account that already has a password", async () => {
    accounts[0].passwordDigest = "digest";
    const result = await requestSetPassword(7, "new@example.com");
    expect(result.status).toBe("has_password");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("still sends a link to an address the account already has, and refuses a different one", async () => {
    accounts[0].emailAddress = "line@example.com";
    expect((await requestSetPassword(7, "line@example.com")).status).toBe("sent");
    expect((await requestSetPassword(7, "other@example.com")).status).toBe("different_email");
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it("reports when the email could not be sent", async () => {
    mocks.send.mockResolvedValue(false);
    expect((await requestSetPassword(7, "new@example.com")).status).toBe("send_failed");
  });
});

describe("completeSetPassword", () => {
  const token = () => createSetPasswordToken(7, "new@example.com");

  it("stores the address, the verification time and a hashed password together", async () => {
    await expect(completeSetPassword(token(), 7, "long-enough")).resolves.toEqual({ status: "success" });
    const { where, data } = mocks.updateMany.mock.calls[0][0];
    expect(where).toMatchObject({ id: 7, passwordDigest: null });
    expect(data.emailAddress).toBe("new@example.com");
    expect(data.emailVerifiedAt).toBeInstanceOf(Date);
    await expect(bcrypt.compare("long-enough", data.passwordDigest)).resolves.toBe(true);
  });

  it("refuses a link opened by a different account", async () => {
    accounts.push({ id: 8, emailAddress: null, passwordDigest: null });
    expect((await completeSetPassword(token(), 8, "long-enough")).status).toBe("wrong_account");
  });

  it("refuses an expired link", async () => {
    const old = createSetPasswordToken(7, "new@example.com", Date.now() - 61 * 60 * 1000);
    expect((await completeSetPassword(old, 7, "long-enough")).status).toBe("expired");
  });

  it.each(["", "abc", "a.b", "a.b.c"])("refuses a malformed token %j", async (bad) => {
    expect((await completeSetPassword(bad, 7, "long-enough")).status).toBe("invalid");
  });

  it("refuses a token with any part edited", async () => {
    const raw = Buffer.from(token(), "base64url");
    for (const index of [0, 12, raw.length - 1]) {
      const edited = Buffer.from(raw);
      edited[index] ^= 1;
      const result = await completeSetPassword(edited.toString("base64url"), 7, "long-enough");
      expect(result.status).toBe("invalid");
    }
  });

  it("does not expose the address in the link", () => {
    const signed = token();
    expect(signed).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(signed, "base64url").toString("latin1")).not.toContain("example.com");
  });

  it("refuses a token made with another secret", async () => {
    const signed = token();
    vi.stubEnv("AUTH_SECRET", "other-secret");
    expect((await completeSetPassword(signed, 7, "long-enough")).status).toBe("invalid");
  });

  it("refuses a second use once the account has a password", async () => {
    const signed = token();
    accounts[0].passwordDigest = "digest";
    expect((await completeSetPassword(signed, 7, "long-enough")).status).toBe("has_password");
  });

  it("reports has_password when the update changes no row", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    expect((await completeSetPassword(token(), 7, "long-enough")).status).toBe("has_password");
  });

  it("works once: the same link succeeds, then fails", async () => {
    mocks.updateMany.mockImplementation(async ({ where, data }) => {
      const account = accounts.find((a) => a.id === where.id && a.passwordDigest === where.passwordDigest);
      if (!account) return { count: 0 };
      Object.assign(account, { emailAddress: data.emailAddress, passwordDigest: data.passwordDigest });
      return { count: 1 };
    });
    const link = token();
    expect((await completeSetPassword(link, 7, "first-password")).status).toBe("success");
    const stored = accounts[0].passwordDigest;
    expect((await completeSetPassword(link, 7, "second-password")).status).toBe("has_password");
    expect(accounts[0].passwordDigest).toBe(stored);
  });

  it("refuses when another account stored the address in mixed case after the link was sent", async () => {
    const link = token();
    accounts.push({ id: 8, emailAddress: "New@Example.com", passwordDigest: null });
    expect((await completeSetPassword(link, 7, "long-enough")).status).toBe("email_taken");
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("refuses when the unique index rejects the write", async () => {
    mocks.updateMany.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));
    expect((await completeSetPassword(token(), 7, "long-enough")).status).toBe("email_taken");
  });

  it("refuses a short password", async () => {
    expect((await completeSetPassword(token(), 7, "short")).status).toBe("invalid_password");
  });

  it.each(["expired", "wrong_account", "invalid", "short"])("writes nothing when refused (%s)", async (kind) => {
    const t = kind === "expired" ? createSetPasswordToken(7, "new@example.com", 0) : kind === "invalid" ? "x" : token();
    await completeSetPassword(t, kind === "wrong_account" ? 8 : 7, kind === "short" ? "short" : "long-enough");
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});
