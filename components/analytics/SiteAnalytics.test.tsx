import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const usePathname = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("@next/third-parties/google", () => ({
  GoogleAnalytics: ({ gaId }: { gaId: string }) => <i data-ga={gaId} />,
}));
vi.mock("@/components/analytics/GaClickTracker", () => ({ default: () => <i data-clicks="" /> }));

const { default: SiteAnalytics } = await import("./SiteAnalytics");
const html = (path: string) => {
  usePathname.mockReturnValue(path);
  return renderToStaticMarkup(<SiteAnalytics gaId="G-TEST" />);
};

describe("SiteAnalytics", () => {
  it.each(["/set-password/some-token", "/set-password/link"])("loads nothing on %s", (path) => {
    expect(html(path)).toBe("");
  });

  it.each(["/", "/set-password", "/member", "/modules"])("loads GA and click tracking on %s", (path) => {
    expect(html(path)).toContain('data-ga="G-TEST"');
    expect(html(path)).toContain("data-clicks");
  });
});
