import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock("@/lib/auth", () => ({ signIn: mocks.signIn }));

const { POST } = await import("./route");

const SITE = "https://www.twisupport.com";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const LINE_AUTH_URL = "https://access.line.me/oauth2/v2.1/authorize?client_id=x";

function post(fields: Record<string, string>, headers: Record<string, string> = {}) {
  const body = new URLSearchParams(fields);
  return POST(
    new Request(`${SITE}/api/line-login`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: SITE, "user-agent": IPHONE, ...headers },
      body,
    })
  );
}

describe("POST /api/line-login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("LINE_CLIENT_ID", "channel-id");
    vi.stubEnv("LINE_CLIENT_SECRET", "channel-secret");
    mocks.signIn.mockResolvedValue(LINE_AUTH_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("answers with a 303 straight to the LINE authorization URL (no JavaScript hop)", async () => {
    const res = await post({ target: "join" });

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(LINE_AUTH_URL);
    expect(mocks.signIn).toHaveBeenCalledWith("line", { redirectTo: "/join", redirect: false }, undefined);
  });

  it.each([
    ["iPhone", IPHONE],
    ["Android", ANDROID],
  ])("does not force the QR-code screen on %s", async (_name, ua) => {
    await post({ target: "login" }, { "user-agent": ua });

    expect(mocks.signIn).toHaveBeenCalledWith("line", { redirectTo: "/", redirect: false }, undefined);
  });

  it("keeps the QR-code screen as the default on desktop", async () => {
    await post({ target: "login" }, { "user-agent": DESKTOP });

    expect(mocks.signIn).toHaveBeenCalledWith(
      "line",
      { redirectTo: "/", redirect: false },
      { initial_amr_display: "lineqr" }
    );
  });

  it("carries the chosen identity to profile-setup for registration", async () => {
    await post({ target: "register", userType: "general_public", caregiverType: "family_caregiver" });

    expect(mocks.signIn).toHaveBeenCalledWith(
      "line",
      {
        redirectTo: "/api/auth/profile-setup?userType=general_public&caregiverType=family_caregiver",
        redirect: false,
      },
      undefined
    );
  });

  it.each([
    ["login", "/login"],
    ["join", "/join"],
    ["register", "/register"],
  ])("sends %s back to %s with line_not_configured when a credential is blank", async (target, page) => {
    vi.stubEnv("LINE_CLIENT_SECRET", "   ");

    const res = await post({ target });

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${SITE}${page}?error=line_not_configured`);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("rejects a post from another site", async () => {
    const res = await post({ target: "login" }, { origin: "https://evil.example" });

    expect(res.status).toBe(403);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("rejects an unknown target", async () => {
    const res = await post({ target: "https://evil.example" });

    expect(res.status).toBe(400);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
});
