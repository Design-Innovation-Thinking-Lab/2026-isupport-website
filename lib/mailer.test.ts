import { afterEach, describe, expect, it, vi } from "vitest";
import { sendPasswordResetEmail, sendSetPasswordEmail, sendVerificationEmail } from "@/lib/mailer";

describe("sendVerificationEmail", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("prints the link and reports success in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const verifyUrl = "http://localhost/api/auth/verify-email/0123456789abcdef";

    await expect(sendVerificationEmail("new@example.com", verifyUrl)).resolves.toBe(true);

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("new@example.com"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(verifyUrl));
  });

  it("reports success and sends from the twisupport.com address by default in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", undefined);
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchSpy);
    const verifyUrl = "https://twisupport.com/api/auth/verify-email/0123456789abcdef";

    await expect(sendVerificationEmail("new@example.com", verifyUrl)).resolves.toBe(true);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [endpoint, options] = fetchSpy.mock.calls[0];
    expect(endpoint).toBe("https://api.resend.com/emails");
    const body = JSON.parse(options.body);
    expect(body).toMatchObject({
      from: "TW iSupport <noreply@twisupport.com>",
      to: "new@example.com",
      subject: "請驗證您的 TW iSupport 帳號",
    });
    expect(body.html).toContain(verifyUrl);
  });

  it("lets RESEND_FROM_EMAIL override the sender", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "Team <team@example.org>");
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchSpy);

    await sendVerificationEmail("new@example.com", "https://twisupport.com/v/1");

    expect(JSON.parse(fetchSpy.mock.calls[0][1].body).from).toBe("Team <team@example.org>");
  });

  it("reports failure and logs when the Resend API key is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendVerificationEmail("new@example.com", "https://twisupport.com/v/1")
    ).resolves.toBe(false);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith("RESEND_API_KEY 未設定，無法寄送驗證信");
  });

  it("reports failure and logs the status when Resend rejects the request", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 422 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rawToken = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    await expect(
      sendVerificationEmail("new@example.com", `https://twisupport.com/v/${rawToken}`)
    ).resolves.toBe(false);

    expect(errorSpy).toHaveBeenCalledWith("驗證信寄送失敗", { status: 422 });
    expect(errorSpy.mock.calls.flat().join(" ")).not.toContain(rawToken);
  });

  it("reports failure when the Resend call throws", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    const failure = new Error("network unavailable");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(failure));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendVerificationEmail("new@example.com", "https://twisupport.com/v/1")
    ).resolves.toBe(false);

    expect(errorSpy).toHaveBeenCalledWith("驗證信寄送失敗", failure);
  });
});

describe("sendPasswordResetEmail", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("prints the one-hour reset link in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const resetUrl = "http://localhost/reset-password/0123456789abcdef";

    await sendPasswordResetEmail("registered@example.com", resetUrl);

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("registered@example.com"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(resetUrl));
  });

  it("sends a one-hour password reset message through Resend in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", undefined);
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchSpy);
    const resetUrl = "https://isupport.tw/reset-password/0123456789abcdef";

    await sendPasswordResetEmail("registered@example.com", resetUrl);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [endpoint, options] = fetchSpy.mock.calls[0];
    expect(endpoint).toBe("https://api.resend.com/emails");
    const body = JSON.parse(options.body);
    expect(body).toMatchObject({
      from: "TW iSupport <noreply@twisupport.com>",
      to: "registered@example.com",
      subject: "重設您的 TW iSupport 密碼",
    });
    expect(body.html).toContain(resetUrl);
    expect(body.html).toContain("一小時內有效");
  });

  it("records a token-free server error when the Resend API key is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rawToken = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    await sendPasswordResetEmail(
      "registered@example.com",
      `https://isupport.tw/reset-password/${rawToken}`
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledOnce();
    expect(errorSpy).toHaveBeenCalledWith("RESEND_API_KEY 未設定，無法寄送密碼重設信");
    expect(errorSpy.mock.calls.flat().join(" ")).not.toContain(rawToken);
  });

  it("records a token-free server error when Resend rejects the request", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rawToken = "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";

    await sendPasswordResetEmail(
      "registered@example.com",
      `https://isupport.tw/reset-password/${rawToken}`
    );

    expect(errorSpy).toHaveBeenCalledWith("密碼重設信寄送失敗", { status: 503 });
    expect(errorSpy.mock.calls.flat().join(" ")).not.toContain(rawToken);
  });

  it("does not surface or log request contents when the Resend call throws", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network unavailable")));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rawToken = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

    await expect(
      sendPasswordResetEmail(
        "registered@example.com",
        `https://isupport.tw/reset-password/${rawToken}`
      )
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith("密碼重設信寄送失敗");
    expect(errorSpy.mock.calls.flat().join(" ")).not.toContain(rawToken);
  });
});

describe("sendSetPasswordEmail", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    [{ ok: true, status: 200 }, true],
    [{ ok: false, status: 403 }, false],
  ])("reports whether the provider accepted the email (%#)", async (response, expected) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "resend-test-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchSpy = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchSpy);
    const url = "https://twisupport.com/set-password/token";

    await expect(sendSetPasswordEmail("new@example.com", url)).resolves.toBe(expected);
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body).html).toContain(url);
  });

  it("reports failure when the API key is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(sendSetPasswordEmail("new@example.com", "https://x.test")).resolves.toBe(false);
  });
});
