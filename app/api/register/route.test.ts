import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const findUnique = vi.fn();
const createUser = vi.fn();
const checkRateLimit = vi.fn();
const issueVerificationEmail = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique, create: createUser },
  },
}));

vi.mock("@/lib/rate-limit", () => ({ checkRateLimit }));
vi.mock("@/lib/email-verification", () => ({ issueVerificationEmail }));
vi.mock("bcryptjs", () => ({
  default: { hash: vi.fn(async () => "hashed-password"), compare: vi.fn() },
}));

const { POST } = await import("./route");

function request(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/register (email/password)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimit.mockResolvedValue({ ok: true, retryAfterSeconds: 0 });
    findUnique.mockResolvedValue(null);
    createUser.mockImplementation(async ({ data }) => ({ id: 7, ...data }));
    issueVerificationEmail.mockResolvedValue(true);
  });

  it("returns 201 with emailSent true when the verification email was sent", async () => {
    const response = await POST(request({ email: "new@example.com", password: "password123" }));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ ok: true, emailSent: true });
    expect(issueVerificationEmail).toHaveBeenCalledWith(7, "new@example.com", "http://localhost");
  });

  it("returns 201 with emailSent false and still creates the user when sending fails", async () => {
    issueVerificationEmail.mockResolvedValue(false);

    const response = await POST(request({ email: "new@example.com", password: "password123" }));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ ok: true, emailSent: false });
    expect(createUser).toHaveBeenCalledTimes(1);
  });

  it("returns 201 with emailSent false, keeps the user and logs when issuing the token throws", async () => {
    const failure = new Error("token write failed");
    issueVerificationEmail.mockRejectedValue(failure);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(request({ email: "new@example.com", password: "password123" }));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ ok: true, emailSent: false });
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "Verification email issue failed after registration",
      { userId: 7, error: failure }
    );
    errorSpy.mockRestore();
  });

  it("rejects an email that differs from an existing account only by case", async () => {
    findUnique.mockResolvedValue({ id: 5, emailAddress: "abc@gmail.com" });

    const response = await POST(request({ email: "Abc@Gmail.com", password: "password123" }));

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({ error: "此電子信箱已被使用" });
    expect(findUnique).toHaveBeenCalledWith({ where: { emailAddress: "abc@gmail.com" } });
    expect(createUser).not.toHaveBeenCalled();
    expect(issueVerificationEmail).not.toHaveBeenCalled();
  });

  it("stores and emails the normalized address", async () => {
    const response = await POST(
      request({ email: "  New@Example.COM ", password: "password123", userType: "general_public" })
    );

    expect(response.status).toBe(201);
    expect(createUser).toHaveBeenCalledWith({
      data: {
        emailAddress: "new@example.com",
        passwordDigest: "hashed-password",
        userType: "general_public",
        caregiverType: null,
      },
    });
    expect(issueVerificationEmail).toHaveBeenCalledWith(7, "new@example.com", "http://localhost");
  });

  it.each([
    [{ password: "password123" }],
    [{ email: "new@example.com" }],
    [{ email: 123, password: "password123" }],
    [{ email: "   ", password: "password123" }],
  ])("rejects a missing or invalid email or password: %j", async (body) => {
    const response = await POST(request(body));

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });
});
