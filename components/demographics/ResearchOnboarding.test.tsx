/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const research = vi.hoisted(() => ({ demographics: false }));
vi.mock("@/lib/research", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/research")>();
  return {
    ...actual,
    get DEMOGRAPHICS_PROMPT_ENABLED() {
      return research.demographics;
    },
  };
});

const { default: ResearchOnboarding } = await import("./ResearchOnboarding");

const EMPTY = { ageBracket: null, gender: null, educationLevel: null, city: null, occupation: null };

describe("ResearchOnboarding after granting consent", () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    research.demographics = false;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    delete (window as unknown as { __researchDone?: boolean }).__researchDone;
    sessionStorage.clear();
    fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function grantConsent() {
    await act(async () => {
      root.render(<ResearchOnboarding consentGranted={null} initial={EMPTY} />);
    });
    const grant = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("我同意參與研究"),
    );
    expect(grant).toBeDefined();
    await act(async () => {
      grant!.click();
    });
  }

  it("closes after consent without asking demographics while the demographic prompt is off", async () => {
    await grantConsent();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/profile/consent");
    expect(container.textContent).toBe("");
    expect((window as unknown as { __researchDone?: boolean }).__researchDone).toBe(true);
  });

  it("continues to the demographic questions after consent while the demographic prompt is on", async () => {
    research.demographics = true;
    await grantConsent();

    expect(container.textContent).not.toBe("");
    expect(container.textContent).not.toContain("我同意參與研究");
    expect((window as unknown as { __researchDone?: boolean }).__researchDone).toBeUndefined();
  });
});
