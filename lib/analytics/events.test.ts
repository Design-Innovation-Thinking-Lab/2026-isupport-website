// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendGAEvent = vi.fn();
vi.mock("@next/third-parties/google", () => ({ sendGAEvent: (...args: unknown[]) => sendGAEvent(...args) }));

const { trackEvent, pickParams, callCategory, setParticipantProperty } = await import("./events");

describe("GA4 自訂事件模組", () => {
  beforeEach(() => {
    sendGAEvent.mockReset();
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("不在清單上的參數（例如電話）會被丟掉", () => {
    trackEvent("click_call", { category: "1966", page: "/resources", phone: "0912345678" } as never);
    expect(sendGAEvent).toHaveBeenCalledWith("event", "click_call", { category: "1966", page: "/resources" });
  });

  it("每個事件的參數鍵都不含個資欄位", () => {
    for (const name of ["click_call", "click_apply", "check_start", "check_result", "region_change", "login", "sign_up", "join_complete", "guide_play", "guide_complete"] as const) {
      const out = pickParams(name, { email: "a@b.c", phone: "09", name: "王", userId: 1, studyId: "F01", user_id: 1 });
      expect(out, name).toEqual({});
    }
  });

  it("沒設 GA ID 時什麼都不送也不丟錯", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    expect(() => trackEvent("check_start")).not.toThrow();
    expect(() => setParticipantProperty(true)).not.toThrow();
    expect(sendGAEvent).not.toHaveBeenCalled();
  });

  it("使用者屬性 participant 只送 yes／no", () => {
    setParticipantProperty(true);
    expect(sendGAEvent).toHaveBeenCalledWith("set", "user_properties", { participant: "yes" });
  });

  it("電話類別：規格範例表", () => {
    expect(callCategory("tel:1966")).toBe("1966");
    expect(callCategory("tel:02-2753-5966", "center")).toBe("center");
    expect(callCategory("tel:0227376789")).toBe("other");
  });
});
