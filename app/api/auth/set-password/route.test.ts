import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  request: vi.fn(),
  complete: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/set-password", () => ({
  requestSetPassword: mocks.request,
  completeSetPassword: mocks.complete,
}));

const { POST: requestLink } = await import("./request/route");
const { POST: complete } = await import("./[token]/route");

const post = (body: unknown) =>
  new NextRequest("http://localhost/api/auth/set-password", {
    method: "POST",
    body: JSON.stringify(body),
  });
const params = { params: Promise.resolve({ token: "t" }) };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: "7" } });
  mocks.checkRateLimit.mockResolvedValue({ ok: true, retryAfterSeconds: 0 });
});

describe("POST /api/auth/set-password/request", () => {
  it("requires a signed-in account", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await requestLink(post({ email: "a@example.com" }))).status).toBe(401);
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it.each([null, {}, { email: 1 }, { email: "nope" }, { email: `${"a".repeat(250)}@example.com` }])(
    "rejects an invalid body %#",
    async (body) => {
      expect((await requestLink(post(body))).status).toBe(400);
      expect(mocks.request).not.toHaveBeenCalled();
    }
  );

  it("stops at the rate limit", async () => {
    mocks.checkRateLimit.mockResolvedValue({ ok: false, retryAfterSeconds: 30 });
    const response = await requestLink(post({ email: "a@example.com" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it.each([
    ["sent", 200],
    ["email_taken", 409],
    ["has_password", 409],
    ["different_email", 409],
    ["send_failed", 502],
    ["no_user", 401],
  ])("maps %s to %i", async (status, code) => {
    mocks.request.mockResolvedValue({ status });
    expect((await requestLink(post({ email: " A@Example.com" }))).status).toBe(code);
    expect(mocks.request).toHaveBeenCalledWith(7, "a@example.com", "http://localhost");
  });
});

describe("POST /api/auth/set-password/[token]", () => {
  it("requires a signed-in account", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await complete(post({ password: "long-enough" }), params)).status).toBe(401);
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("rejects a body without a password", async () => {
    expect((await complete(post({}), params)).status).toBe(400);
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it.each([
    ["success", 200],
    ["invalid", 400],
    ["expired", 400],
    ["invalid_password", 400],
    ["wrong_account", 403],
    ["has_password", 409],
    ["email_taken", 409],
  ])("maps %s to %i", async (status, code) => {
    mocks.complete.mockResolvedValue({ status });
    expect((await complete(post({ password: "long-enough" }), params)).status).toBe(code);
    expect(mocks.complete).toHaveBeenCalledWith("t", 7, "long-enough");
  });
});
