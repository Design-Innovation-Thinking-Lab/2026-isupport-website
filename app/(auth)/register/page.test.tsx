// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, back: mocks.back, refresh: vi.fn() }),
  useSearchParams: () => mocks.searchParams,
}));

const { default: RegisterPage } = await import("./page");

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("RegisterPage", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.clearAllMocks();
    mocks.searchParams = new URLSearchParams();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function buttonWithText(text: string) {
    return Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === text
    ) as HTMLButtonElement;
  }

  async function setValue(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  // LINE 按鈕是一般 HTML 表單 POST（React 不攔），jsdom 不會真的送出；這裡擋下預設動作，只看畫面狀態。
  function stopNativeSubmit() {
    container.addEventListener("submit", (e) => e.preventDefault());
  }

  function lineForm(label: string) {
    return buttonWithText(label).closest("form") as HTMLFormElement;
  }

  async function register(email: string, password: string) {
    act(() => root.render(<RegisterPage />));

    // Identity: medical staff needs no second choice.
    const medical = container.querySelector(
      'input[name="userType"]'
    ) as HTMLInputElement;
    await act(async () => {
      medical.click();
    });
    await act(async () => {
      buttonWithText("用信箱註冊").click();
    });
    await setValue(container.querySelector("#email") as HTMLInputElement, email);
    await setValue(container.querySelector("#password") as HTMLInputElement, password);

    const form = (container.querySelector("#email") as HTMLInputElement).closest("form") as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
  }

  function resendInput() {
    const form = Array.from(container.querySelectorAll("form")).find((candidate) =>
      candidate.textContent?.includes("重寄驗證信")
    );
    return form?.querySelector("input") as HTMLInputElement | undefined;
  }

  it("shows the LINE-not-configured message when redirected back with line_not_configured", () => {
    mocks.searchParams = new URLSearchParams("error=line_not_configured");
    act(() => root.render(<RegisterPage />));

    expect(container.textContent).toContain("LINE 登入尚未設定，請改用電子信箱登入。");
  });

  it("posts LINE registration as a plain form with the chosen identity", async () => {
    act(() => root.render(<RegisterPage />));
    const medical = container.querySelector('input[name="userType"]') as HTMLInputElement;
    await act(async () => medical.click());
    const form = lineForm("使用 LINE 註冊");

    expect(form.getAttribute("method")).toBe("post");
    expect(form.getAttribute("action")).toBe("/api/line-login");
    expect((form.querySelector('input[name="target"]') as HTMLInputElement).value).toBe("register");
    expect((form.querySelector('input[type="hidden"][name="userType"]') as HTMLInputElement).value).toBe("medical_staff");
  });

  it("clears an earlier registration message and shows the pending label when LINE registration starts", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "此電子信箱已被使用" }), { status: 422 })
    );
    await register("taken@example.com", "password123");
    expect(container.textContent).toContain("此電子信箱已被使用");
    stopNativeSubmit();

    await act(async () => buttonWithText("使用 LINE 註冊").click());

    expect(container.textContent).not.toContain("此電子信箱已被使用");
    expect(buttonWithText("跳轉中…").disabled).toBe(true);
  });

  it("does not start LINE registration before an identity is chosen", async () => {
    act(() => root.render(<RegisterPage />));
    const submitted = vi.fn();
    container.addEventListener("submit", (e) => { submitted(); e.preventDefault(); });

    await act(async () => buttonWithText("使用 LINE 註冊").click());

    expect(submitted).not.toHaveBeenCalled();
    expect(buttonWithText("使用 LINE 註冊")).toBeTruthy();
    expect(container.textContent).toContain("請先選擇您的身份");
  });

  it("shows no error message without an error code", () => {
    act(() => root.render(<RegisterPage />));

    expect(container.textContent).not.toContain("LINE 登入尚未設定");
  });

  it("shows the sent-notice completion screen with a pre-filled resend form and never calls signIn", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true, emailSent: true }), { status: 201 })
    );

    await register("new@example.com", "password123");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/register",
      expect.objectContaining({ method: "POST" })
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      email: "new@example.com",
      password: "password123",
      userType: "medical_staff",
    });
    expect(container.textContent).toContain("帳號已建立");
    expect(container.textContent).toContain("驗證信已寄到 new@example.com");
    expect(container.textContent).not.toContain("驗證信沒有寄出去");
    expect(resendInput()?.value).toBe("new@example.com");
    expect(container.querySelector('a[href="/login"]')?.textContent).toBe("前往登入");
    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("shows the not-sent completion screen with a pre-filled resend form and never calls signIn", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true, emailSent: false }), { status: 201 })
    );

    await register("new@example.com", "password123");

    expect(container.textContent).toContain("帳號已建立");
    expect(container.textContent).toContain(
      "帳號已經建立，但驗證信沒有寄出去。請按下面的按鈕重寄一次。"
    );
    expect(container.textContent).not.toContain("驗證信已寄到");
    expect(resendInput()?.value).toBe("new@example.com");
    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("stays on the form and shows the server error when registration is rejected", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "此電子信箱已被使用" }), { status: 422 })
    );

    await register("taken@example.com", "password123");

    expect(container.textContent).toContain("此電子信箱已被使用");
    expect(container.textContent).not.toContain("帳號已建立");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
});
