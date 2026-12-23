import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Outfit: () => ({ variable: "outfit" }),
  Noto_Sans_TC: () => ({ variable: "noto" }),
}));
vi.mock("@next/third-parties/google", () => ({ GoogleAnalytics: () => null }));
vi.mock("./globals.css", () => ({}));

const { metadata } = await import("./layout");
const { organizationJsonLd } = await import("@/lib/structured-data");

describe("網站改名 TW iSupport（副標：失智照顧幫幫我）", () => {
  it("網站標題、分享用的站名、說明文字都用新名稱，分頁標題照「頁名 | TW iSupport」", () => {
    const title = metadata.title as { template: string; default: string };
    expect(title.default).toBe("TW iSupport — 失智照顧幫幫我");
    expect(title.template).toBe("%s | TW iSupport");
    expect(metadata.openGraph).toMatchObject({ siteName: "TW iSupport" });
    expect(metadata.description).toContain("TW iSupport");
    expect(JSON.stringify(metadata)).not.toContain("iSupport @ Taiwan");
  });

  it("給搜尋引擎的組織資料，名稱是 TW iSupport，另附副標，創辦單位照舊", () => {
    const org = organizationJsonLd();
    expect(org.name).toBe("TW iSupport");
    expect(org.alternateName).toBe("失智照顧幫幫我");
    expect(org.founder.map((f) => f.name)).toEqual(["台北醫學大學", "Flinders University"]);
    expect(JSON.stringify(org)).not.toContain("iSupport @ Taiwan");
  });
});
