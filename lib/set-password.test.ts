import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } },
}));
vi.mock("@/lib/mailer", () => ({ sendSetPasswordEmail: mocks.send }));

const { checkSetPasswordLink, completeSetPassword, createSetPasswordToken, requestSetPassword } =
  await import("./set-password");

type Account = { id: number; emailAddress: string | null; passwordDigest: string | null };
let accounts: Account[];

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret");
  accounts = [{ id: 7, emailAddress: null, passwordDigest: null }];
  mocks.findUnique.mockReset().mockImplementation(async ({ where }) =>
    accounts.find((a) => (where.id ? a.id === where.id : a.emailAddress === where.emailAddress)) ?? null
  );
  mocks.updateMany.mockReset().mockResolvedValue({ count: 1 });
  mocks.send.mockReset().mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("requestSetPassword", () => {
  it("sends a link to the normalized address and writes nothing to the account", async () => {
    const result = await requestSetPassword(7, " New@Example.com ", "http://localhost");
    expect(result.status).toBe("sent");
    const [to, url] = mocks.send.mock.calls[0];
    expect(to).toBe("new@example.com");
    const token = new URL(url).pathname.replace("/set-password/", "");
    await expect(checkSetPasswordLink(token, 7)).resolves.toEqual({
      status: "valid",
      email: "new@example.com",
    });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an address used by another account", async () => {
    accounts.push({ id: 8, emailAddress: "taken@example.com", passwordDigest: null });
    const result = await requestSetPassword(7, "taken@example.com", "http://localhost");
    expect(result.status).toBe("email_taken");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("rejects an account that already has a password", async () => {
    accounts[0].passwordDigest = "digest";
    const result = await requestSetPassword(7, "new@example.com", "http://localhost");
    expect(result.status).toBe("has_password");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("still sends a link to an address the account already has, and refuses a different one", async () => {
    accounts[0].emailAddress = "line@example.com";
    expect((await requestSetPassword(7, "line@example.com", "http://localhost")).status).toBe("sent");
    expect((await requestSetPassword(7, "other@example.com", "http://localhost")).status).toBe("different_email");
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it("reports when the email could not be sent", async () => {
    mocks.send.mockResolvedValue(false);
    expect((await requestSetPassword(7, "new@example.com", "http://localhost")).status).toBe("send_failed");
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

  it("lets only one of two simultaneous submissions win", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    expect((await completeSetPassword(token(), 7, "long-enough")).status).toBe("has_password");
  });

  it("refuses when the address was registered after the link was sent", async () => {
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
