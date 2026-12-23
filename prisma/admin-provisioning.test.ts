import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { provisionAdmin, type AdminProvisioningDb } from "./admin-provisioning";

const PASSWORD = "Sup3r-secret-pw";
const LOOKUP = {
  where: { emailAddress: { equals: "admin@example.com", mode: "insensitive" } },
  orderBy: { id: "asc" },
};

const findMany = vi.fn();
const create = vi.fn();
const update = vi.fn();
const db = { user: { findMany, create, update } } as unknown as AdminProvisioningDb;

const logs: string[] = [];
const log = (message: string) => logs.push(message);

function env(overrides: Record<string, string | undefined> = {}) {
  return {
    DATABASE_URL: "postgresql://user:pw@127.0.0.1:5433/test",
    SEED_ADMIN_EMAIL: "admin@example.com",
    SEED_ADMIN_PASSWORD: PASSWORD,
    ...overrides,
  };
}

function expectNoWrites() {
  expect(findMany).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
}

describe("provisionAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logs.length = 0;
  });

  describe("when no user has the email", () => {
    it("creates a verified administrator with a bcrypt hash of the password", async () => {
      findMany.mockResolvedValue([]);
      const before = Date.now();

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "created" });
      expect(findMany).toHaveBeenCalledWith(LOOKUP);
      expect(update).not.toHaveBeenCalled();
      expect(create).toHaveBeenCalledTimes(1);
      const { data } = create.mock.calls[0][0];
      expect(data.emailAddress).toBe("admin@example.com");
      expect(data.isAdmin).toBe(true);
      expect(data.emailVerifiedAt).toBeInstanceOf(Date);
      expect(data.emailVerifiedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(data.passwordDigest.startsWith("$2")).toBe(true);
      expect(data.passwordDigest).not.toContain(PASSWORD);
      expect(bcrypt.getRounds(data.passwordDigest)).toBe(12);
      expect(await bcrypt.compare(PASSWORD, data.passwordDigest)).toBe(true);
    });

    it("looks up and stores the normalized email when the case or spacing differs", async () => {
      findMany.mockResolvedValue([]);

      await provisionAdmin(db, env({ SEED_ADMIN_EMAIL: "  Admin@Example.COM " }), log);

      expect(findMany).toHaveBeenCalledWith(LOOKUP);
      expect(create.mock.calls[0][0].data.emailAddress).toBe("admin@example.com");
    });
  });

  describe("when a user already has the email", () => {
    it("promotes a verified non-admin and leaves everything else untouched", async () => {
      findMany.mockResolvedValue([{ emailAddress: "admin@example.com", id: 7, isAdmin: null, emailVerifiedAt: new Date() }]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "promoted" });
      expect(create).not.toHaveBeenCalled();
      expect(update).toHaveBeenCalledTimes(1);
      expect(update).toHaveBeenCalledWith({ where: { id: 7 }, data: { isAdmin: true } });
      expect(logs.join("\n")).toContain("Promoted");
      expect(logs.join("\n")).not.toContain("not verified");
    });

    it("promotes an unverified non-admin and warns that it cannot sign in yet", async () => {
      findMany.mockResolvedValue([{ emailAddress: "admin@example.com", id: 8, isAdmin: false, emailVerifiedAt: null }]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "promoted" });
      expect(update).toHaveBeenCalledWith({ where: { id: 8 }, data: { isAdmin: true } });
      expect(logs.join("\n")).toContain("Promoted");
      expect(logs.join("\n")).toContain("not verified");
    });

    it("promotes an older account whose email differs only in case", async () => {
      findMany.mockResolvedValue([{ emailAddress: "Admin@Example.com", id: 11, isAdmin: false, emailVerifiedAt: new Date() }]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "promoted" });
      expect(findMany).toHaveBeenCalledWith(LOOKUP);
      expect(create).not.toHaveBeenCalled();
      expect(update).toHaveBeenCalledWith({
        where: { id: 11 },
        data: { isAdmin: true, emailAddress: "admin@example.com" },
      });
    });

    it("rewrites an older administrator's email so it can sign in", async () => {
      findMany.mockResolvedValue([{ emailAddress: "Admin@Example.com", id: 15, isAdmin: true, emailVerifiedAt: new Date() }]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "already_admin" });
      expect(update).toHaveBeenCalledWith({
        where: { id: 15 },
        data: { emailAddress: "admin@example.com" },
      });
      expect(logs.join("\n")).not.toContain("nothing changed");
    });

    it("promotes the exact address when an older spelling also exists", async () => {
      findMany.mockResolvedValue([
        { emailAddress: "Admin@Example.com", id: 16, isAdmin: false, emailVerifiedAt: new Date() },
        { emailAddress: "admin@example.com", id: 17, isAdmin: false, emailVerifiedAt: new Date() },
      ]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "promoted" });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update).toHaveBeenCalledWith({ where: { id: 17 }, data: { isAdmin: true } });
    });

    it("ignores a database match that is a different address", async () => {
      findMany.mockResolvedValue([
        { emailAddress: "axb@example.com", id: 12, isAdmin: false, emailVerifiedAt: new Date() },
        { emailAddress: "A_B@example.com", id: 13, isAdmin: false, emailVerifiedAt: new Date() },
      ]);

      const result = await provisionAdmin(db, env({ SEED_ADMIN_EMAIL: "a_b@example.com" }), log);

      expect(result).toEqual({ status: "promoted" });
      expect(update).toHaveBeenCalledTimes(1);
      expect(update).toHaveBeenCalledWith({
        where: { id: 13 },
        data: { isAdmin: true, emailAddress: "a_b@example.com" },
      });
    });

    it("creates a new account when only a different address matches", async () => {
      findMany.mockResolvedValue([{ emailAddress: "axb@example.com", id: 14, isAdmin: false, emailVerifiedAt: new Date() }]);

      const result = await provisionAdmin(db, env({ SEED_ADMIN_EMAIL: "a_b@example.com" }), log);

      expect(result).toEqual({ status: "created" });
      expect(update).not.toHaveBeenCalled();
    });

    it("writes nothing and says so when the account is already an administrator", async () => {
      findMany.mockResolvedValue([{ emailAddress: "admin@example.com", id: 9, isAdmin: true, emailVerifiedAt: new Date() }]);

      const result = await provisionAdmin(db, env(), log);

      expect(result).toEqual({ status: "already_admin" });
      expect(create).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
      expect(logs.join("\n")).toContain("already an administrator");
    });
  });

  describe("without configuration", () => {
    it.each([
      ["absent", undefined],
      ["empty", ""],
      ["blank", "   "],
    ])("reports DATABASE_URL as missing when it is %s and touches no data", async (_label, value) => {
      const result = await provisionAdmin(db, env({ DATABASE_URL: value }), log);

      expect(result).toEqual({ status: "missing_config", missing: ["DATABASE_URL"] });
      expectNoWrites();
      expect(logs.join("\n")).toContain("DATABASE_URL");
    });

    it.each([
      ["absent", undefined],
      ["empty", ""],
      ["blank", "   "],
    ])("reports SEED_ADMIN_PASSWORD as missing when it is %s and touches no data", async (_label, value) => {
      const result = await provisionAdmin(db, env({ SEED_ADMIN_PASSWORD: value }), log);

      expect(result).toEqual({ status: "missing_config", missing: ["SEED_ADMIN_PASSWORD"] });
      expectNoWrites();
      expect(logs.join("\n")).toContain("SEED_ADMIN_PASSWORD");
      expect(logs.join("\n")).not.toContain("SEED_ADMIN_EMAIL");
    });

    it.each([
      ["absent", undefined],
      ["empty", ""],
      ["blank", "   "],
    ])("reports SEED_ADMIN_EMAIL as missing when it is %s and touches no data", async (_label, value) => {
      const result = await provisionAdmin(db, env({ SEED_ADMIN_EMAIL: value }), log);

      expect(result).toEqual({ status: "missing_config", missing: ["SEED_ADMIN_EMAIL"] });
      expectNoWrites();
      expect(logs.join("\n")).toContain("SEED_ADMIN_EMAIL");
      expect(logs.join("\n")).not.toContain(PASSWORD);
    });

    it("names every variable that is missing", async () => {
      const result = await provisionAdmin(db, {}, log);

      expect(result).toEqual({
        status: "missing_config",
        missing: ["DATABASE_URL", "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD"],
      });
      expectNoWrites();
      expect(logs.join("\n")).toContain("SEED_ADMIN_EMAIL");
      expect(logs.join("\n")).toContain("SEED_ADMIN_PASSWORD");
    });
  });

  it("never writes the password to the output in any outcome", async () => {
    findMany.mockResolvedValueOnce([]);
    await provisionAdmin(db, env(), log);
    findMany.mockResolvedValueOnce([{ emailAddress: "admin@example.com", id: 1, isAdmin: null, emailVerifiedAt: null }]);
    await provisionAdmin(db, env(), log);
    findMany.mockResolvedValueOnce([{ emailAddress: "admin@example.com", id: 1, isAdmin: true, emailVerifiedAt: new Date() }]);
    await provisionAdmin(db, env(), log);
    await provisionAdmin(db, env({ SEED_ADMIN_EMAIL: "" }), log);

    expect(logs).toHaveLength(4);
    for (const line of logs) {
      expect(line).not.toContain(PASSWORD);
    }
  });
});
