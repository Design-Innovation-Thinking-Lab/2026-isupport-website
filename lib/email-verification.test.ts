import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createToken = vi.fn();
const sendVerificationEmail = vi.fn();

vi.mock("@/lib/db", () => ({
  db: { emailVerificationToken: { create: createToken } },
}));
vi.mock("@/lib/mailer", () => ({ sendVerificationEmail }));

const { issueVerificationEmail } = await import("./email-verification");

function sha256Hex(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function rawTokenFromUrl(url: string) {
  return new URL(url).pathname.split("/").at(-1)!;
}

describe("issueVerificationEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createToken.mockResolvedValue({});
    sendVerificationEmail.mockResolvedValue(true);
  });

  it("creates a different token on every call", async () => {
    await issueVerificationEmail(7, "abc@gmail.com", "http://localhost");
    await issueVerificationEmail(7, "abc@gmail.com", "http://localhost");

    expect(createToken).toHaveBeenCalledTimes(2);
    const [first, second] = createToken.mock.calls.map(([arg]) => arg.data.tokenDigest);
    expect(first).not.toBe(second);

    const [firstUrl, secondUrl] = sendVerificationEmail.mock.calls.map(([, url]) => url as string);
    expect(rawTokenFromUrl(firstUrl)).not.toBe(rawTokenFromUrl(secondUrl));
  });

  it("stores only the SHA-256 hex of the raw token that is embedded in the emailed URL", async () => {
    await issueVerificationEmail(7, "abc@gmail.com", "http://localhost:3000");

    const [to, url] = sendVerificationEmail.mock.calls[0] as [string, string];
    const rawToken = rawTokenFromUrl(url);
    const { data } = createToken.mock.calls[0][0];

    expect(to).toBe("abc@gmail.com");
    expect(url).toBe(`http://localhost:3000/api/auth/verify-email/${rawToken}`);
    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(data.userId).toBe(7);
    expect(data.tokenDigest).toBe(sha256Hex(rawToken));
    expect(data.tokenDigest).not.toBe(rawToken);
    expect(JSON.stringify(createToken.mock.calls)).not.toContain(rawToken);
  });

  it("makes the token valid for 24 hours", async () => {
    const before = Date.now();
    await issueVerificationEmail(7, "abc@gmail.com", "http://localhost");
    const after = Date.now();

    const { expiresAt } = createToken.mock.calls[0][0].data as { expiresAt: Date };
    const day = 24 * 60 * 60 * 1000;
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + day);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + day);
  });

  it.each([true, false])("resolves to the mailer result (%s)", async (sent) => {
    sendVerificationEmail.mockResolvedValue(sent);

    await expect(issueVerificationEmail(7, "abc@gmail.com", "http://localhost")).resolves.toBe(
      sent
    );
  });

  it("stores the token before sending so a stored digest always exists for a sent link", async () => {
    await issueVerificationEmail(7, "abc@gmail.com", "http://localhost");

    expect(createToken.mock.invocationCallOrder[0]).toBeLessThan(
      sendVerificationEmail.mock.invocationCallOrder[0]
    );
  });
});
