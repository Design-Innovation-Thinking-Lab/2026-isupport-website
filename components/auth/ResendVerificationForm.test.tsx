// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResendVerificationForm from "./ResendVerificationForm";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("ResendVerificationForm", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function input() {
    return container.querySelector("input") as HTMLInputElement;
  }

  async function submit() {
    const form = container.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    // let the fetch and json() promises settle
    await act(async () => {
      await Promise.resolve();
    });
  }

  async function typeEmail(value: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input(), value);
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("pre-fills the email field and offers the resend button", () => {
    act(() => root.render(<ResendVerificationForm initialEmail="abc@gmail.com" />));

    expect(input().value).toBe("abc@gmail.com");
    expect(container.querySelector("button")?.textContent).toBe("重寄驗證信");
  });

  it("starts empty when no initial email is given", () => {
    act(() => root.render(<ResendVerificationForm />));

    expect(input().value).toBe("");
  });

  it("posts the entered email and shows the server message on 200", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: "如果這個信箱已註冊但還沒驗證，我們已重寄驗證信。" }), {
        status: 200,
      })
    );
    act(() => root.render(<ResendVerificationForm initialEmail="abc@gmail.com" />));
    await typeEmail("other@example.com");

    await submit();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/verify-email/resend",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "other@example.com" }),
      })
    );
    expect(container.textContent).toContain("如果這個信箱已註冊但還沒驗證，我們已重寄驗證信。");
  });

  it("shows the wait message on 429", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "請稍後再試" }), { status: 429 }));
    act(() => root.render(<ResendVerificationForm initialEmail="abc@gmail.com" />));

    await submit();

    expect(container.textContent).toContain("剛剛已經寄過，請過幾分鐘再試。");
  });

  it("shows the generic failure message on other errors and on network failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    act(() => root.render(<ResendVerificationForm initialEmail="abc@gmail.com" />));

    await submit();
    expect(container.textContent).toContain("重寄沒有成功，請稍後再試。");

    fetchMock.mockRejectedValueOnce(new Error("network unavailable"));
    await submit();
    expect(container.textContent).toContain("重寄沒有成功，請稍後再試。");
  });
});
