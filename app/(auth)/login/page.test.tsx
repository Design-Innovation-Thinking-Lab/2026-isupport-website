// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh, back: mocks.back }),
  useSearchParams: () => mocks.searchParams,
}));

const { default: LoginPage } = await import("./page");

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("LoginPage", () => {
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

  async function openEmailLogin() {
    await act(async () => {
      buttonWithText("用信箱登入").click();
    });
  }

  async function submitLogin(email: string, password: string) {
    await openEmailLogin();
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

  function resendForm() {
    return Array.from(container.querySelectorAll("form")).find((form) =>
      form.textContent?.includes("重寄驗證信")
    );
  }

  // LINE 按鈕是一般 HTML 表單 POST（React 不攔），jsdom 不會真的送出；這裡擋下預設動作，只看畫面狀態。
  function stopNativeSubmit() {
    container.addEventListener("submit", (e) => e.preventDefault());
  }

  function lineForm(label: string) {
    return buttonWithText(label).closest("form") as HTMLFormElement;
  }

  function render() {
    act(() => root.render(<LoginPage />));
  }

  it("shows the explanation and a resend form pre-filled with the typed email on email_not_verified", async () => {
    mocks.signIn.mockResolvedValue({ error: "CredentialsSignin", code: "email_not_verified" });
    render();

    await submitLogin("abc@gmail.com", "right-password");

    expect(mocks.signIn).toHaveBeenCalledWith("credentials", {
      email: "abc@gmail.com",
      password: "right-password",
      redirect: false,
    });
    expect(container.textContent).toContain(
      "這個信箱還沒有完成驗證。請到信箱點驗證連結；找不到信的話，可以重寄一封。"
    );
    expect(container.textContent).not.toContain("Email 或密碼錯誤。");
    const form = resendForm();
    expect(form).toBeDefined();
    const resendInput = form!.querySelector("input") as HTMLInputElement;
    expect(resendInput.value).toBe("abc@gmail.com");
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("shows the generic message without a resend form for any other error", async () => {
    mocks.signIn.mockResolvedValue({ error: "CredentialsSignin", code: "credentials" });
    render();

    await submitLogin("abc@gmail.com", "wrong-password");

    expect(container.textContent).toContain("Email 或密碼錯誤。");
    expect(container.textContent).not.toContain("還沒有完成驗證");
    expect(resendForm()).toBeUndefined();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("shows the same generic message when the error carries no code", async () => {
    mocks.signIn.mockResolvedValue({ error: "CredentialsSignin" });
    render();

    await submitLogin("missing@example.com", "any-password");

    expect(container.textContent).toContain("Email 或密碼錯誤。");
    expect(resendForm()).toBeUndefined();
  });

  it("goes to the home page after a successful sign-in", async () => {
    mocks.signIn.mockResolvedValue({ error: null, code: undefined, ok: true });
    render();

    await submitLogin("abc@gmail.com", "right-password");

    expect(mocks.push).toHaveBeenCalledWith("/");
    expect(mocks.refresh).toHaveBeenCalled();
    expect(container.textContent).not.toContain("Email 或密碼錯誤。");
  });

  it("shows the LINE-not-configured message when redirected back with line_not_configured", () => {
    mocks.searchParams = new URLSearchParams("error=line_not_configured");
    render();

    expect(container.textContent).toContain("LINE 登入尚未設定，請改用電子信箱登入。");
    expect(container.textContent).not.toContain("登入失敗，請重試。");
  });

  it("posts the LINE button as a plain form to /api/line-login so the server redirect opens the LINE app", () => {
    render();
    const form = lineForm("使用 LINE 登入");

    expect(form.getAttribute("method")).toBe("post");
    expect(form.getAttribute("action")).toBe("/api/line-login");
    expect((form.querySelector('input[name="target"]') as HTMLInputElement).value).toBe("login");
  });

  it("shows the pending label after submitting and restores it when the page is shown again", async () => {
    render();
    stopNativeSubmit();

    await act(async () => buttonWithText("使用 LINE 登入").click());
    expect(buttonWithText("跳轉中…").disabled).toBe(true);

    // Back from LINE: the browser may restore this page from bfcache.
    await act(async () => window.dispatchEvent(new Event("pageshow")));
    expect(buttonWithText("使用 LINE 登入").disabled).toBe(false);
  });

  it("clears an earlier email-login message when the LINE button is pressed", async () => {
    mocks.signIn.mockResolvedValue({ error: "CredentialsSignin", code: "email_not_verified" });
    render();
    await submitLogin("someone@example.com", "password123");
    expect(resendForm()).toBeTruthy();
    stopNativeSubmit();

    await act(async () => buttonWithText("使用 LINE 登入").click());

    expect(container.textContent).not.toContain("這個信箱還沒有完成驗證");
    expect(resendForm()).toBeFalsy();
  });

  it("keeps the generic message for any other error code", () => {
    mocks.searchParams = new URLSearchParams("error=OAuthSignin");
    render();

    expect(container.textContent).toContain("登入失敗，請重試。");
    expect(container.textContent).not.toContain("LINE 登入尚未設定");
  });

  it("shows no error message without an error code", () => {
    render();

    expect(container.textContent).not.toContain("LINE 登入尚未設定");
    expect(container.textContent).not.toContain("登入失敗，請重試。");
  });

  it("always shows the registration link, with or without an error", async () => {
    mocks.signIn.mockResolvedValue({ error: "CredentialsSignin", code: "credentials" });
    render();

    const link = () => container.querySelector('a[href="/register"]');
    expect(link()?.textContent).toBe("免費註冊");

    await submitLogin("abc@gmail.com", "wrong-password");

    expect(link()?.textContent).toBe("免費註冊");
  });
});
