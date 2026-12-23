// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendGAEvent = vi.fn();
vi.mock("@next/third-parties/google", () => ({ sendGAEvent: (...args: unknown[]) => sendGAEvent(...args) }));

const { default: GaSessionEvents } = await import("./GaSessionEvents");
type Props = Parameters<typeof GaSessionEvents>[0];

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("GaSessionEvents（登入事件與受測者屬性）", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST");
    sendGAEvent.mockReset();
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllEnvs();
  });

  const mount = (p: Props) => act(() => root.render(<GaSessionEvents {...p} />));
  const eventNames = () => sendGAEvent.mock.calls.filter((c) => c[0] === "event").map((c) => c[1]);

  it("同一筆登入只送一次 login（換頁再載入不重送）", () => {
    const props: Props = {
      isParticipant: false,
      latestLogin: { id: 5, method: "line", at: "2026-12-01T10:00:00Z" },
      accountCreatedAt: "2026-10-01T00:00:00Z",
    };
    mount(props);
    act(() => root.unmount());
    root = createRoot(container);
    mount(props);
    expect(eventNames()).toEqual(["login"]);
    expect(sendGAEvent).toHaveBeenCalledWith("event", "login", { method: "line" });
  });

  it("帳號在登入前 10 分鐘內建立：login 與 sign_up 都送", () => {
    mount({
      isParticipant: true,
      latestLogin: { id: 6, method: "email", at: "2026-12-01T10:01:00Z" },
      accountCreatedAt: "2026-12-01T10:00:00Z",
    });
    expect(eventNames()).toEqual(["login", "sign_up"]);
    expect(sendGAEvent).toHaveBeenCalledWith("set", "user_properties", { participant: "yes" });
  });

  it("localStorage 被擋時改用 cookie，重新載入不重送 login", () => {
    const spyGet = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const spySet = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const props: Props = {
      isParticipant: false,
      latestLogin: { id: 77, method: "line", at: "2026-12-01T10:00:00Z" },
      accountCreatedAt: "2026-10-01T00:00:00Z",
    };
    mount(props);
    act(() => root.unmount());
    root = createRoot(container);
    mount(props);
    expect(eventNames()).toEqual(["login"]);
    spyGet.mockRestore();
    spySet.mockRestore();
  });

  it("沒有登入紀錄只設屬性", () => {
    mount({ isParticipant: false, latestLogin: null, accountCreatedAt: "2026-12-01T10:00:00Z" });
    expect(eventNames()).toEqual([]);
    expect(sendGAEvent).toHaveBeenCalledWith("set", "user_properties", { participant: "no" });
  });
});
