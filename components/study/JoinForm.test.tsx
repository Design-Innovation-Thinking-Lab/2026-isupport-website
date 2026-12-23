// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }), usePathname: () => "/join" }));

const { default: JoinForm } = await import("./JoinForm");

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("JoinForm（/join 綁定表單）", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    push.mockReset();
    refresh.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    act(() => root.render(<JoinForm />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function setValue(id: string, value: string) {
    const input = container.querySelector<HTMLInputElement>(`#${id}`)!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async function submit(studyId: string, last3: string) {
    setValue("studyId", studyId);
    setValue("phoneLast3", last3);
    await act(async () => {
      container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {});
  }

  const alertText = () => container.querySelector('[role="alert"]')?.textContent ?? null;

  it("兩個欄位都有標籤，按鈕寫確認加入", () => {
    expect(container.querySelector('label[for="studyId"]')?.textContent).toBe("研究編號");
    expect(container.querySelector('label[for="phoneLast3"]')?.textContent).toBe("聯絡電話最後 3 碼");
    expect(container.querySelector('button[type="submit"]')?.textContent).toBe("確認加入");
  });

  it("成功後到會員頁，送出的內容只有編號與末 3 碼", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await submit("f01", "678");
    expect(push).toHaveBeenCalledWith("/member");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/join");
    expect(JSON.parse(init.body)).toEqual({ studyId: "f01", phoneLast3: "678" });
  });

  it("比對不符顯示同一句提示", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "mismatch" }), { status: 409 }));
    await submit("F99", "000");
    expect(alertText()).toBe("研究編號或電話末 3 碼不正確，請再確認一次。");
    expect(push).not.toHaveBeenCalled();
  });

  it("被鎖住時告訴受測者幾分鐘後再試", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "rate_limited", retryAfterSeconds: 600 }), { status: 429 }),
    );
    await submit("F01", "111");
    expect(alertText()).toContain("10 分鐘後再試");
  });

  it("研究編號被鎖住一天時改寫幾小時後再試，並請受測者聯絡研究團隊", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "rate_limited", retryAfterSeconds: 80000 }), { status: 429 }),
    );
    await submit("F01", "111");
    expect(alertText()).toBe("嘗試次數太多，請 23 小時後再試，或聯絡研究團隊。");
  });

  it("編號已被綁走時請受測者聯絡研究團隊", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "contact_team" }), { status: 409 }));
    await submit("F01", "678");
    expect(alertText()).toContain("請聯絡研究團隊");
  });

  describe("按過「暫不參與」之後重新加入", () => {
    const DECLINED_TEXT = "您先前選擇不參與研究。若想加入，請按下方按鈕重新閱讀研究說明。";

    const buttonByText = (text: string) =>
      Array.from(container.querySelectorAll("button")).find((b) => b.textContent === text) ?? null;
    const dialog = () => container.querySelector('[role="dialog"]');
    const click = async (button: HTMLButtonElement | null) => {
      expect(button).not.toBeNull();
      await act(async () => {
        button!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await act(async () => {});
    };

    function mountDeclined() {
      act(() => root.unmount());
      root = createRoot(container);
      act(() => root.render(<JoinForm consentDeclined />));
    }

    // /api/profile/consent 依 granted 回應，/api/join 回傳 joinResponses 依序的結果
    function stubServer(joinResponses: Response[]) {
      fetchMock.mockImplementation(async (url: string) => {
        if (url === "/api/profile/consent") return new Response(JSON.stringify({ ok: true }), { status: 200 });
        return joinResponses.shift() ?? new Response(JSON.stringify({ ok: true }), { status: 200 });
      });
    }

    it("一般進頁（沒有婉拒過）：不顯示重新同意的入口", () => {
      expect(container.textContent).not.toContain(DECLINED_TEXT);
      expect(buttonByText("重新閱讀研究說明")).toBeNull();
    });

    it("婉拒過的人進頁就看到說明句與「重新閱讀研究說明」按鈕", () => {
      mountDeclined();
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(DECLINED_TEXT);
      expect(buttonByText("重新閱讀研究說明")).not.toBeNull();
      expect(dialog()).toBeNull();
    });

    it("按下按鈕打開研究說明，同意後入口消失並能完成綁定", async () => {
      mountDeclined();
      stubServer([new Response(JSON.stringify({ ok: true }), { status: 200 })]);

      await click(buttonByText("重新閱讀研究說明"));
      expect(dialog()?.textContent).toContain("邀請您參與研究");

      await click(buttonByText("我同意參與研究"));
      const consentCall = fetchMock.mock.calls.find(([url]) => url === "/api/profile/consent")!;
      expect(JSON.parse(consentCall[1].body)).toEqual({ granted: true });
      expect(dialog()).toBeNull();
      expect(container.textContent).not.toContain(DECLINED_TEXT);
      expect(refresh).toHaveBeenCalled();

      await submit("F01", "678");
      expect(push).toHaveBeenCalledWith("/member");
    });

    it("在視窗再按一次「暫不參與」：視窗關閉，入口仍在", async () => {
      mountDeclined();
      stubServer([]);

      await click(buttonByText("重新閱讀研究說明"));
      await click(buttonByText("暫不參與"));
      expect(dialog()).toBeNull();
      expect(container.textContent).toContain(DECLINED_TEXT);
    });

    it("送出時伺服器回 consent_required：顯示同一句說明與按鈕，不顯示舊的「請重新整理」", async () => {
      stubServer([new Response(JSON.stringify({ error: "consent_required" }), { status: 403 })]);
      await submit("F01", "678");
      expect(alertText()).toContain(DECLINED_TEXT);
      expect(container.textContent).not.toContain("重新整理頁面看同意內容");
      expect(buttonByText("重新閱讀研究說明")).not.toBeNull();
      expect(push).not.toHaveBeenCalled();
    });
  });
});
