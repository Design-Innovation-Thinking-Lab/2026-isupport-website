import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const update = vi.fn();
const auth = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));

vi.mock("@/lib/db", () => ({
  db: {
    user: { update },
  },
}));

const { GET } = await import("./route");

function profileSetupRequest(query = "userType=general_public&caregiverType=family_caregiver") {
  return new NextRequest(`http://localhost/api/auth/profile-setup?${query}`);
}

describe("GET /api/auth/profile-setup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: { id: "42" } });
  });

  it("redirects to the site root and records the identity with an active session and userType", async () => {
    update.mockResolvedValueOnce({ id: 42 });

    const response = await GET(profileSetupRequest());

    expect(update).toHaveBeenCalledTimes(1);
    expect(response.headers.get("location")).toBe("http://localhost/");
  });

  it("redirects to the site root without a database write with an active session and no userType", async () => {
    const response = await GET(profileSetupRequest(""));

    expect(update).not.toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/");
  });

  it("redirects to /login without a database write with no session and userType present", async () => {
    auth.mockResolvedValue(null);

    const response = await GET(profileSetupRequest());

    expect(update).not.toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("redirects to /login without a database write with no session and no userType", async () => {
    auth.mockResolvedValue(null);

    const response = await GET(profileSetupRequest(""));

    expect(update).not.toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("treats a session without a user id as no session", async () => {
    auth.mockResolvedValue({ user: {} });

    const response = await GET(profileSetupRequest());

    expect(update).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("logs the user identifier when the identity update fails", async () => {
    const databaseError = new Error("database unavailable");
    update.mockRejectedValueOnce(databaseError);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(profileSetupRequest());

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/");
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to update user identity",
      expect.objectContaining({ userId: 42, error: databaseError })
    );
    errorSpy.mockRestore();
  });

  it("keeps the successful identity update unchanged", async () => {
    update.mockResolvedValueOnce({ id: 42 });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(profileSetupRequest());

    expect(update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: {
        userType: "general_public",
        caregiverType: "family_caregiver",
      },
    });
    expect(response.status).toBe(307);
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
