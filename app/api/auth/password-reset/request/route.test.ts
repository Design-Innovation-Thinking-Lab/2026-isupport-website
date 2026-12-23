import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const findUnique = vi.fn();
const createToken = vi.fn();
const sendPasswordResetEmail = vi.fn();
const checkRateLimit = vi.fn();
const after = vi.hoisted(() => vi.fn());

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after,
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique },
    passwordResetToken: { create: createToken },
  },
}));

vi.mock("@/lib/mailer", () => ({ sendPasswordResetEmail }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit }));

const { POST } = await import("./route");

const registeredUser = {
  id: 42,
  emailAddress: "registered@example.com",
  passwordDigest: "stored-password-digest",
  lineId: null,
  phoneNumber: null,
  tourCompleted: null,
  isAdmin: null,
  userType: null,
  caregiverType: null,
  emailVerifiedAt: new Date("2026-09-01T00:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-09-01T00:00:00.000Z"),
};

function request(email: unknown, ip = "203.0.113.10") {
  return new NextRequest("http://localhost/api/auth/password-reset/request", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ email }),
  });
}

// The route hands its lookup/token/send work to `after()`; tests run that work explicitly.
async function runAfter() {
  for (const [callback] of after.mock.calls.splice(0)) {
    await callback();
  }
}

async function responseSnapshot(email: string) {
  const response = await POST(request(email));
  const result = { status: response.status, body: await response.json() };
  await runAfter();
  return result;
}

describe("POST /api/auth/password-reset/request", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    after.mockReset();
    checkRateLimit.mockResolvedValue({ ok: true, retryAfterSeconds: 0 });
    createToken.mockImplementation(async ({ data }) => ({
      id: 1,
      usedAt: null,
      createdAt: new Date("2026-09-15T00:00:00.000Z"),
      ...data,
    }));
  });

  it("answers registered and unregistered addresses identically while only issuing for the registered address", async () => {
    findUnique
      .mockResolvedValueOnce(registeredUser)
      .mockResolvedValueOnce(null);

    const beforeIssue = Date.now();
    const registeredResponse = await responseSnapshot("registered@example.com");
    const afterIssue = Date.now();
    const unregisteredResponse = await responseSnapshot("missing@example.com");

    expect(registeredResponse).toEqual({
      status: 200,
      body: { message: "若該信箱已註冊，將收到重設信" },
    });
    expect(unregisteredResponse).toEqual(registeredResponse);
    expect(createToken).toHaveBeenCalledTimes(1);
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);

    const resetUrl = sendPasswordResetEmail.mock.calls[0][1] as string;
    const rawToken = new URL(resetUrl).pathname.split("/").at(-1)!;
    const tokenData = createToken.mock.calls[0][0].data;

    expect(sendPasswordResetEmail.mock.calls[0][0]).toBe("registered@example.com");
    expect(resetUrl).toBe(`http://localhost/reset-password/${rawToken}`);
    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenData).toMatchObject({ userId: 42, tokenDigest: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(tokenData.tokenDigest).not.toBe(rawToken);
    expect(tokenData.expiresAt.getTime()).toBeGreaterThanOrEqual(beforeIssue + 60 * 60 * 1000);
    expect(tokenData.expiresAt.getTime()).toBeLessThanOrEqual(afterIssue + 60 * 60 * 1000);
  });

  it("answers before the lookup, token write and send run, handing them to after()", async () => {
    findUnique.mockResolvedValue(registeredUser);

    const response = await POST(request("registered@example.com"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ message: "若該信箱已註冊，將收到重設信" });
    expect(after).toHaveBeenCalledOnce();
    expect(findUnique).not.toHaveBeenCalled();
    expect(createToken).not.toHaveBeenCalled();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();

    await runAfter();

    expect(createToken).toHaveBeenCalledOnce();
    expect(sendPasswordResetEmail).toHaveBeenCalledOnce();
  });

  it("logs and keeps the standard answer when the work inside after() throws", async () => {
    const failure = new Error("database unavailable");
    findUnique.mockRejectedValue(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await responseSnapshot("registered@example.com");

    expect(result.status).toBe(200);
    expect(errorSpy).toHaveBeenCalledWith("Password reset request failed", { error: failure });
    errorSpy.mockRestore();
  });

  it("treats a LINE-only account exactly like an unregistered address", async () => {
    findUnique
      .mockResolvedValueOnce({
        ...registeredUser,
        id: 43,
        emailAddress: "line-only@example.com",
        passwordDigest: null,
        lineId: "U1234567890",
      })
      .mockResolvedValueOnce(null);

    const lineOnlyResponse = await responseSnapshot("line-only@example.com");
    const unregisteredResponse = await responseSnapshot("missing@example.com");

    expect(lineOnlyResponse).toEqual(unregisteredResponse);
    expect(createToken).not.toHaveBeenCalled();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "   ", { nested: "registered@example.com" }])(
    "rejects a missing or non-string email without touching dependencies: %j",
    async (email) => {
      const response = await POST(request(email));

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({ error: "請提供電子信箱" });
      expect(after).not.toHaveBeenCalled();
      expect(findUnique).not.toHaveBeenCalled();
      expect(createToken).not.toHaveBeenCalled();
      expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    }
  );

  it("checks the configured address and origin limits with independent keys", async () => {
    findUnique.mockResolvedValue(null);

    await POST(request("  Registered@Example.com  ", "198.51.100.20"));
    await runAfter();

    expect(checkRateLimit).toHaveBeenCalledTimes(2);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "password_reset_request:registered@example.com",
      3,
      60 * 60
    );
    expect(checkRateLimit).toHaveBeenCalledWith(
      "password_reset_request_ip:198.51.100.20",
      10,
      60 * 60
    );
    expect(findUnique).toHaveBeenCalledWith({
      where: { emailAddress: "registered@example.com" },
    });
  });

  it("returns the same registration-neutral 429 answer after the address limit", async () => {
    checkRateLimit.mockResolvedValue({ ok: false, retryAfterSeconds: 1800 });

    const registeredResponse = await POST(request("registered@example.com"));
    const registeredSnapshot = {
      status: registeredResponse.status,
      retryAfter: registeredResponse.headers.get("Retry-After"),
      body: await registeredResponse.json(),
    };
    const missingResponse = await POST(request("missing@example.com"));
    const missingSnapshot = {
      status: missingResponse.status,
      retryAfter: missingResponse.headers.get("Retry-After"),
      body: await missingResponse.json(),
    };

    expect(registeredSnapshot).toEqual({
      status: 429,
      retryAfter: "1800",
      body: { error: "請稍後再試" },
    });
    expect(missingSnapshot).toEqual(registeredSnapshot);
    expect(checkRateLimit).toHaveBeenCalledTimes(4);
    expect(after).not.toHaveBeenCalled();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("blocks different addresses when their shared origin reaches its limit", async () => {
    findUnique.mockResolvedValue(null);
    checkRateLimit
      .mockResolvedValueOnce({ ok: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ ok: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ ok: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ ok: false, retryAfterSeconds: 900 });

    const first = await POST(request("first@example.com", "192.0.2.30"));
    const second = await POST(request("second@example.com", "192.0.2.30"));
    await runAfter();

    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBe("900");
    await expect(second.json()).resolves.toEqual({ error: "請稍後再試" });
    expect(checkRateLimit).toHaveBeenCalledWith(
      "password_reset_request:first@example.com",
      3,
      60 * 60
    );
    expect(checkRateLimit).toHaveBeenCalledWith(
      "password_reset_request:second@example.com",
      3,
      60 * 60
    );
    expect(checkRateLimit).toHaveBeenCalledTimes(4);
    expect(
      checkRateLimit.mock.calls.filter(([key]) => key === "password_reset_request_ip:192.0.2.30")
    ).toHaveLength(2);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it("keeps the standard answer and records a token-free error when sending throws", async () => {
    const deliveryError = new Error("provider unavailable");
    findUnique.mockResolvedValue(registeredUser);
    sendPasswordResetEmail.mockRejectedValueOnce(deliveryError);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(request("registered@example.com"));
    await runAfter();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      message: "若該信箱已註冊，將收到重設信",
    });
    expect(createToken).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledOnce();
    expect(errorSpy).toHaveBeenCalledWith("Password reset email delivery failed", {
      userId: 42,
    });

    const resetUrl = sendPasswordResetEmail.mock.calls[0][1] as string;
    const rawToken = new URL(resetUrl).pathname.split("/").at(-1)!;
    const loggedRecord = errorSpy.mock.calls.flat().join(" ");
    expect(loggedRecord).not.toContain(rawToken);
    expect(loggedRecord).not.toContain(registeredUser.passwordDigest);
    errorSpy.mockRestore();
  });
});
