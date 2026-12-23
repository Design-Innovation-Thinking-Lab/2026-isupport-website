import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const completePasswordReset = vi.fn();

vi.mock("@/lib/password-reset", () => ({ completePasswordReset }));

const routeModule = await import("./route").catch(() => ({}));
const POST = "POST" in routeModule ? routeModule.POST : undefined;

function request(password: unknown) {
  return new NextRequest("http://localhost/api/auth/password-reset/raw-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

async function post(password: unknown) {
  if (typeof POST !== "function") throw new TypeError("POST is not a function");
  return POST(request(password), {
    params: Promise.resolve({ token: "raw-token" }),
  });
}

describe("POST /api/auth/password-reset/[token]", () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["invalid", "重設連結無效，請重新提出申請"],
    ["used", "重設連結已使用，請重新提出申請"],
    ["expired", "重設連結已過期，請重新提出申請"],
    ["invalid_password", "密碼至少需要 8 個字元"],
  ])("maps %s to a distinguishable 400 response", async (status, error) => {
    completePasswordReset.mockResolvedValue({ status });

    const response = await post("new-password");

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error });
    expect(completePasswordReset).toHaveBeenCalledWith("raw-token", "new-password");
  });

  it("returns 200 after a successful password reset", async () => {
    completePasswordReset.mockResolvedValue({ status: "success" });

    const response = await post("new-password");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ message: "密碼重設成功" });
  });

  it.each([undefined, null, 123, { nested: "new-password" }])(
    "rejects a missing or non-string password without calling the reset service: %j",
    async (password) => {
      const response = await post(password);

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({ error: "密碼至少需要 8 個字元" });
      expect(completePasswordReset).not.toHaveBeenCalled();
    }
  );
});
