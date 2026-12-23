/** @vitest-environment jsdom */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getByRole, queryAllByRole } from "@/components/ui/test-role";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/resources/goal/foreign",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { default: ForeignPage } = await import("@/app/(main)/resources/goal/foreign/page");
const { default: DiagnosisPage } = await import("@/app/(main)/resources/goal/diagnosis/page");
const { default: CareGoalPage } = await import("@/app/(main)/resources/goal/care/page");
const { default: HospitalPage } = await import("@/app/(main)/resources/goal/hospital/page");
const { default: MoneyPage } = await import("@/app/(main)/resources/goal/money/page");
const { default: WanderingPage } = await import("@/app/(main)/resources/goal/wandering/page");
const { default: SupportPage } = await import("@/app/(main)/resources/goal/support/page");
const { default: PlanningPage } = await import("@/app/(main)/resources/goal/planning/page");

// 頁面、大標、返回連結、頁底有沒有「看全部照顧資源」「照顧累了的時候」、有沒有申請長照色帶
const PAGES = [
  { name: "聘僱外籍看護", Page: ForeignPage, back: "/resources/goal/care", all: true, carer: true, apply: true },
  { name: "確認是不是失智", Page: DiagnosisPage, back: "/resources", all: false, carer: true, apply: false },
  { name: "找人照顧家人", Page: CareGoalPage, back: "/resources#confirmed", all: true, carer: true, apply: true },
  { name: "家人正在住院", Page: HospitalPage, back: "/resources#confirmed", all: true, carer: true, apply: true },
  { name: "錢與補助", Page: MoneyPage, back: "/resources#confirmed", all: true, carer: true, apply: true },
  { name: "防走失", Page: WanderingPage, back: "/resources#confirmed", all: true, carer: true, apply: true },
  { name: "照顧者的心理支持", Page: SupportPage, back: "/resources#confirmed", all: true, carer: false, apply: false },
  { name: "預先安排", Page: PlanningPage, back: "/resources#confirmed", all: true, carer: true, apply: false },
] as const;

function open(Page: () => React.ReactElement) {
  const box = document.createElement("div");
  box.innerHTML = renderToStaticMarkup(<Page />);
  return box;
}

describe("照顧資源 8 個目標頁共用的新版版型", () => {
  for (const p of PAGES) {
    describe(p.name, () => {
      it("照顧者打開這一頁，看到一個大標、返回連結和縣市按鈕", () => {
        const box = open(p.Page);
        const h1 = queryAllByRole(box, "heading").filter((h) => h.tagName === "H1");
        expect(h1.map((h) => h.textContent)).toEqual([p.name]);
        expect(getByRole(box, "link", /^‹ /).getAttribute("href")).toBe(p.back);
        const group = getByRole(box, "group", "家人住的縣市");
        expect(queryAllByRole(group, "button").map((b) => b.textContent)).toEqual(["臺北市", "新北市", "其他縣市"]);
      });

      it("看得到本頁目錄，目錄的每一項都跳得到頁面上真的有的那一區", () => {
        const box = open(p.Page);
        const toc = getByRole(box, "navigation", "本頁內容");
        const links = queryAllByRole(toc, "link");
        expect(links.length).toBeGreaterThan(0);
        for (const a of links) {
          const id = a.getAttribute("href")!.slice(1);
          expect(box.querySelector(`#${id}`), `${a.textContent} 要跳到 #${id}`).toBeTruthy();
        }
        // 頂部進度條一開始收著（捲過目錄才出現），裡面有「回到頂端」
        const bar = box.querySelector('nav[aria-label="本頁進度"]')!;
        expect(bar.hasAttribute("hidden")).toBe(true);
        expect(bar.textContent).toContain("回到頂端");
        expect(bar.querySelector('[role="progressbar"]')).toBeTruthy();
      });

      it("頁底入口與申請長照色帶：該有的有，不該有的沒有", () => {
        const box = open(p.Page);
        const hasAll = queryAllByRole(box, "link", "看全部照顧資源").length > 0;
        expect(hasAll).toBe(p.all);
        const carer = queryAllByRole(box, "link", "照顧者的心理支持").filter((a) => a.closest("[data-carer]"));
        expect(carer.length > 0).toBe(p.carer);
        if (p.carer) expect(carer[0].getAttribute("href")).toBe("/resources/goal/support");
        if (p.carer) expect(carer[0].closest("p")!.textContent).toBe("照顧累了的時候照顧者的心理支持");
        const band = box.querySelector("#apply");
        expect(!!band).toBe(p.apply);
        if (band) expect(getByRole(band, "link", "撥打 1966 申請").getAttribute("href")).toBe("tel:1966");
        // 區塊標題都是 h2，沒有第二個 h1
        expect(queryAllByRole(box, "heading").filter((h) => h.tagName === "H1")).toHaveLength(1);
      });
    });
  }

  it("外籍看護頁的目錄照原型 D 版：四步編號加每步一句重點，「另外」兩項不編號", () => {
    const box = open(ForeignPage);
    const toc = getByRole(box, "navigation", "本頁內容");
    expect(toc.textContent).toContain("照申請順序看");
    const steps = [...toc.querySelectorAll("ol > li")].map((li) => li.querySelector("b")!.textContent);
    expect(steps).toEqual(["誰可以申請", "怎麼申請", "要等多久", "要付哪些費用"]);
    expect([...toc.querySelectorAll("ol .tw-no")].map((n) => n.textContent)).toEqual(["1", "2", "3", "4"]);
    expect([...toc.querySelectorAll(".tw-jd-more li b")].map((b) => b.textContent)).toEqual(["等待期間或看護休假時可以用什麼", "其他常見問題"]);
  });

  it("預防走失頁的目錄先列「家人走失了」，再列「可以先辦的事」（追溯表第 20 項）", () => {
    const box = open(WanderingPage);
    const toc = getByRole(box, "navigation", "本頁內容");
    expect(queryAllByRole(toc, "link").map((a) => a.textContent)).toEqual(["家人走失了", "可以先辦的事"]);
  });

  for (const p of PAGES.filter((x) => x.name !== "聘僱外籍看護")) {
    it(`${p.name}頁的目錄沒有編號也沒有連線：區塊是並列選項，不是要照順序做的步驟`, () => {
      const box = open(p.Page);
      const toc = getByRole(box, "navigation", "本頁內容");
      expect(toc.querySelector("ol")).toBeNull();
      expect(toc.querySelector(".tw-no")).toBeNull();
      expect(toc.textContent).not.toContain("照申請順序看");
      expect(toc.textContent).not.toContain("另外");
      expect(queryAllByRole(toc, "link").length).toBeGreaterThan(0);
      // 頂部進度條也不編號、不畫箭頭
      const bar = box.querySelector('nav[aria-label="本頁進度"]')!;
      expect(bar.querySelector(".tw-n, .tw-ar")).toBeNull();
    });
  }

  it("心理支持頁的「需要有人暫時接手照顧」也列在目錄裡", () => {
    const box = open(SupportPage);
    const toc = getByRole(box, "navigation", "本頁內容");
    expect(queryAllByRole(toc, "link").map((a) => a.textContent).some((t) => t?.includes("需要有人暫時接手照顧"))).toBe(true);
  });
});
