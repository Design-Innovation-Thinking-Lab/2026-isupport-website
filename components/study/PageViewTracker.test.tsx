// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ pathname: "/resources" as string | null }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

const { default: PageViewTracker } = await import("./PageViewTracker");

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("PageViewTracker", () => {
  let container: HTMLDivElement;
  let root: Root;
  const sendBeacon = vi.fn();
  const fetchMock = vi.fn();

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    sendBeacon.mockReset().mockReturnValue(true);
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    Object.defineProperty(navigator, "sendBeacon", { value: sendBeacon, configurable: true, writable: true });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = () => act(() => root.render(<PageViewTracker />));

  it("白名單內的頁面用 sendBeacon 回報路徑，畫面上不多出任何東西", async () => {
    mocks.pathname = "/resources/goal/foreign";
    render();
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeacon.mock.calls[0];
    expect(url).toBe("/api/track/page-view");
    expect(JSON.parse(await (blob as Blob).text())).toEqual({ path: "/resources/goal/foreign" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
  });

  it("不在白名單的頁面（/member）什麼都不送", () => {
    mocks.pathname = "/member";
    render();
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("瀏覽器沒有 sendBeacon 時改用 fetch keepalive", () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true, writable: true });
    mocks.pathname = "/lessons/12";
    render();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/track/page-view");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(init.body)).toEqual({ path: "/lessons/12" });
  });

  it("sendBeacon 回報排不進佇列（回 false）時也改用 fetch", () => {
    sendBeacon.mockReturnValue(false);
    mocks.pathname = "/modules";
    render();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("送出失敗不讓頁面出錯", () => {
    sendBeacon.mockImplementation(() => {
      throw new Error("blocked");
    });
    fetchMock.mockRejectedValue(new Error("offline"));
    mocks.pathname = "/resources";
    expect(() => render()).not.toThrow();
  });

  it("換到另一個白名單頁面時再送一次", () => {
    mocks.pathname = "/resources";
    render();
    mocks.pathname = "/lessons/3";
    render();
    expect(sendBeacon).toHaveBeenCalledTimes(2);
  });
});
