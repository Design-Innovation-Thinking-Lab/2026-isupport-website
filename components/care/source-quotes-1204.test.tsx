/** @vitest-environment jsdom */

// 官方出處監測 2026-12-04 找到的原文落差，修正後照顧者在「找人照顧」頁（臺北市）看到的畫面：
// 機構清冊寫官方現在的更新時間、護理之家督導考核寫 115 年度、補助的電話與洽辦單位出處連到「洽辦資訊」分頁。
// 原文與快照的逐字核對在 lib/care/guides.test.ts、lib/care/source-fixes.test.ts。

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/resources/goal/care",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { default: CareServices } = await import("./CareServices");
const { REGION_KEY } = await import("@/lib/care/storage");

const OLD_PAGE = "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44";
const CONTACT_TAB = "https://dosw.gov.taipei/cp.aspx?n=E043BCDD5FD99A44&s=A1C88B7C5D2C8916";

const flush = async () => {
  for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};

describe("找人照顧頁（臺北市）：官方出處監測 12/04 的修正", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.sessionStorage.clear();
    window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city: "taipei" }));
    await act(async () => root.render(<CareServices />));
    await flush();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const card = (id: string) => container.querySelector(`[data-guide="${id}"]`)!;

  it("住宿式長照機構清冊寫官方現在的更新時間 115-12-02，不再寫 115-10-27", () => {
    const t = card("res-find-all").textContent!;
    expect(t).toContain("更新時間 115-12-02");
    expect(t).not.toContain("115-10-27");
  });

  it("臺北市一般護理之家一覽表頁附的是 115 年度督導考核結果合格名單，114 年評鑑結果照舊，不再寫 113 年度", () => {
    const t = card("res-find-tp").textContent!;
    expect(t).toContain("附有 114 年評鑑結果，與 115 年度督導考核結果合格名單");
    expect(t).not.toContain("113 年度");
  });

  it("補助的洽辦單位與 1999 轉 1571 照舊，出處連到「洽辦資訊」分頁，不連申請說明頁", () => {
    const c = card("res-subsidy-tp");
    expect(c.textContent).toContain("入住老人福利機構者請洽老人福利科；入住護理之家請洽衛生局長期照護科。");
    expect(c.querySelector('a[href="tel:1999,1571"]')).toBeTruthy();
    const hrefs = [...c.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain(CONTACT_TAB);
    expect(hrefs).not.toContain(OLD_PAGE);
    expect([...c.querySelectorAll("a")].find((a) => a.getAttribute("href") === CONTACT_TAB)!.textContent).toContain("住宿式服務機構使用者補助洽辦資訊");
  });
});
