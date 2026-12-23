/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const { ConsentWithdrawalButton } = await import("./ConsentWithdrawalButton");

describe("ConsentWithdrawalButton", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    refresh.mockReset();
    vi.stubGlobal("confirm", vi.fn(() => true));
    vi.stubGlobal("fetch", vi.fn());
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderButton(declined = false) {
    await act(async () => {
      root.render(<ConsentWithdrawalButton userId={101} declined={declined} />);
    });
    return container.querySelector("button") as HTMLButtonElement;
  }

  it("records a withdrawal and refreshes the displayed server data", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true } as Response);
    const button = await renderButton();

    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(confirm).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith("/api/admin/users/101/consent", {
      method: "PATCH",
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("shows a failed request instead of silently pretending it succeeded", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      json: vi.fn(async () => ({ error: "Failed to update research consent" })),
    } as unknown as Response);
    const button = await renderButton();

    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("Failed to update research consent");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not offer another withdrawal after consent is already declined", async () => {
    const button = await renderButton(true);

    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("已婉拒");
    expect(fetch).not.toHaveBeenCalled();
  });
});
