import { beforeEach, describe, expect, it, vi } from "vitest";

const upsert = vi.fn(async (args) => args);

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "103" } })),
}));

vi.mock("@/lib/db", () => ({
  db: { profile: { upsert } },
}));

const { POST } = await import("./route");

describe("POST /api/profile/consent version recording", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([true, false])("records decision %s with the current version and timestamp", async (granted) => {
    const request = new Request("http://localhost/api/profile/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ granted }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(upsert).toHaveBeenCalledWith({
      where: { userId: 103 },
      create: {
        userId: 103,
        researchConsentGranted: granted,
        researchConsentAt: expect.any(Date),
        researchConsentVersion: "2026-07-v1",
      },
      update: {
        researchConsentGranted: granted,
        researchConsentAt: expect.any(Date),
        researchConsentVersion: "2026-07-v1",
      },
    });
  });

  it("rejects an unparseable body with the granted boolean message", async () => {
    const request = new Request("http://localhost/api/profile/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "granted 必須為布林值",
    });
    expect(upsert).not.toHaveBeenCalled();
  });
});
