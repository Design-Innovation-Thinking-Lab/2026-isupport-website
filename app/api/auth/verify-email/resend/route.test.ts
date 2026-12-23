import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const findUnique = vi.fn();
const checkRateLimit = vi.fn();
const issueVerificationEmail = vi.fn();
const after = vi.hoisted(() => vi.fn());

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after,
}));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit }));
vi.mock("@/lib/email-verification", () => ({ issueVerificationEmail }));

const { POST } = await import("./route");

const STANDARD_BODY = { message: "如果這個信箱已註冊但還沒驗證，我們已重寄驗證信。" };

const unverifiedUser = {
  id: 42,
  emailAddress: "abc@gmail.com",
  passwordDigest: "stored-password-digest",
  lineId: null,
  emailVerifiedAt: null,
};

function request(body: unknown, ip = "203.0.113.10") {
  return new NextRequest("http://localhost/api/auth/verify-email/resend", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// The route hands its lookup/send work to `after()`; tests run that work explicitly.
async function runAfter() {
  for (const [callback] of after.mock.calls.splice(0)) {
    await callback();
  }
}

async function snapshot(email: string) {
  const response = await POST(request({ email }));
  const result = { status: response.status, body: await response.json() };
  await runAfter();
  return result;
}

describe("POST /api/auth/verify-email/resend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    after.mockReset();
    checkRateLimit.mockResolvedValue({ ok: true, retryAfterSeconds: 0 });
    issueVerificationEmail.mockResolvedValue(true);
  });

  it("issues a new link for an unverified email/password account", async () => {
    findUnique.mockResolvedValue(unverifiedUser);

    const result = await snapshot("abc@gmail.com");

    expect(result).toEqual({ status: 200, body: STANDARD_BODY });
    expect(issueVerificationEmail).toHaveBeenCalledOnce();
    expect(issueVerificationEmail).toHaveBeenCalledWith(42, "abc@gmail.com", "http://localhost");
  });

  it("answers before the lookup and the send run, handing both to after()", async () => {
    findUnique.mockResolvedValue(unverifiedUser);

    const response = await POST(request({ email: "abc@gmail.com" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(STANDARD_BODY);
    expect(after).toHaveBeenCalledOnce();
    expect(findUnique).not.toHaveBeenCalled();
    expect(issueVerificationEmail).not.toHaveBeenCalled();

    await runAfter();

    expect(findUnique).toHaveBeenCalledOnce();
    expect(issueVerificationEmail).toHaveBeenCalledOnce();
  });

  it("normalizes the address for the lookup and the rate-limit keys", async () => {
    findUnique.mockResolvedValue(unverifiedUser);

    await POST(request({ email: "  ABC@Gmail.com " }, "198.51.100.20"));
    await runAfter();

    expect(findUnique).toHaveBeenCalledWith({ where: { emailAddress: "abc@gmail.com" } });
    expect(checkRateLimit).toHaveBeenCalledTimes(2);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "verify_email_resend_email:abc@gmail.com",
      1,
      10 * 60
    );
    expect(checkRateLimit).toHaveBeenCalledWith(
      "verify_email_resend_ip:198.51.100.20",
      10,
      60 * 60
    );
  });

  it("answers an unknown, password-less, or already-verified address exactly like an unverified one", async () => {
    findUnique.mockResolvedValueOnce(unverifiedUser);
    const unverified = await snapshot("abc@gmail.com");
    expect(issueVerificationEmail).toHaveBeenCalledTimes(1);
    issueVerificationEmail.mockClear();

    findUnique.mockResolvedValueOnce(null);
    const unknown = await snapshot("missing@example.com");
    findUnique.mockResolvedValueOnce({ ...unverifiedUser, passwordDigest: null, lineId: "U123" });
    const lineOnly = await snapshot("abc@gmail.com");
    findUnique.mockResolvedValueOnce({ ...unverifiedUser, emailVerifiedAt: new Date() });
    const verified = await snapshot("abc@gmail.com");

    expect(unknown).toEqual(unverified);
    expect(lineOnly).toEqual(unverified);
    expect(verified).toEqual(unverified);
    expect(issueVerificationEmail).not.toHaveBeenCalled();
  });

  it("keeps the standard answer and leaves a server log when the send reports failure", async () => {
    findUnique.mockResolvedValue(unverifiedUser);
    issueVerificationEmail.mockResolvedValue(false);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await snapshot("abc@gmail.com");

    expect(result).toEqual({ status: 200, body: STANDARD_BODY });
    expect(errorSpy).toHaveBeenCalledWith("Verification email resend was not sent", {
      userId: 42,
    });
    errorSpy.mockRestore();
  });

  it("keeps the standard answer and leaves a server log when issuing throws", async () => {
    findUnique.mockResolvedValue(unverifiedUser);
    const failure = new Error("database unavailable");
    issueVerificationEmail.mockRejectedValue(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await snapshot("abc@gmail.com");

    expect(result).toEqual({ status: 200, body: STANDARD_BODY });
    expect(errorSpy).toHaveBeenCalledWith("Verification email resend failed", {
      userId: 42,
      error: failure,
    });
    errorSpy.mockRestore();
  });

  it("answers 429 with Retry-After when the per-address limit is exceeded", async () => {
    checkRateLimit
      .mockResolvedValueOnce({ ok: false, retryAfterSeconds: 540 })
      .mockResolvedValueOnce({ ok: true, retryAfterSeconds: 0 });

    const response = await POST(request({ email: "abc@gmail.com" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("540");
    expect(findUnique).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    expect(issueVerificationEmail).not.toHaveBeenCalled();
  });

  it("answers 429 with the longer Retry-After when the per-IP limit is exceeded", async () => {
    checkRateLimit
      .mockResolvedValueOnce({ ok: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ ok: false, retryAfterSeconds: 1800 });

    const response = await POST(request({ email: "abc@gmail.com" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("1800");
    expect(after).not.toHaveBeenCalled();
    expect(issueVerificationEmail).not.toHaveBeenCalled();
  });

  it.each([{}, { email: "" }, { email: "   " }, { email: 42 }, { email: { nested: "a@b.c" } }, "not json"])(
    "answers 400 without touching dependencies when email is missing or not a string: %j",
    async (body) => {
      const response = await POST(request(body));

      expect(response.status).toBe(400);
      expect(checkRateLimit).not.toHaveBeenCalled();
      expect(findUnique).not.toHaveBeenCalled();
      expect(after).not.toHaveBeenCalled();
      expect(issueVerificationEmail).not.toHaveBeenCalled();
    }
  );
});
