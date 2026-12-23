/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/resources" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("next/dynamic", () => ({
  default: () =>
    function FakeTourOverlay({ type }: { type: string }) {
      return <div>tour overlay: {type}</div>;
    },
}));
vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("@/components/feedback/LogoutFeedbackModal", () => ({ default: () => null }));

const research = vi.hoisted(() => ({ enabled: true, demographics: false }));
vi.mock("@/lib/research", () => ({
  RESEARCH_CONSENT_DOC_URL: "/research-consent",
  get RESEARCH_FLOW_ENABLED() {
    return research.enabled;
  },
  get DEMOGRAPHICS_PROMPT_ENABLED() {
    return research.demographics;
  },
}));

const { default: Navbar, isNavActive, isTourFreePath } = await import("./Navbar");
const { LINE_URL } = await import("./line");
const { buildCareMenu } = await import("./care-menu-data");
const { getByRole, queryAllByRole } = await import("@/components/ui/test-role");
const careMenu = buildCareMenu();

describe("Navbar highlights the section a sub-page belongs to", () => {
  it("照護資源底下的子頁，「照護資源」也算選中；首頁只有首頁本身算", () => {
    for (const p of ["/resources", "/resources/check", "/resources/all", "/resources/goal/care", "/resources/goal/diagnosis", "/resources/result/8"])
      expect(isNavActive(p, "/resources"), p).toBe(true);
    expect(isNavActive("/resourcesX", "/resources")).toBe(false);
    expect(isNavActive("/modules", "/resources")).toBe(false);
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/resources", "/")).toBe(false);
    expect(isNavActive("/modules/1", "/modules")).toBe(true);
    expect(isNavActive(null, "/")).toBe(false);
  });

  describe("rendered links", () => {
    let container: HTMLDivElement;
    let root: Root;
    beforeEach(() => {
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
      vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ tourDone: true }) })));
    });
    afterEach(async () => {
      await act(async () => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
      route.pathname = "/resources";
    });

    const render = async (user: Parameters<typeof Navbar>[0]["user"] = null) => {
      await act(async () => {
        root.render(<Navbar user={user} careMenu={careMenu} />);
        await Promise.resolve();
      });
    };

    it("在 /resources/check 時，導覽列的「照顧資源」標成目前所在，「首頁」沒有", async () => {
      route.pathname = "/resources/check";
      await render({ emailAddress: "caregiver@example.com" });
      expect(getByRole(container, "link", "照顧資源").getAttribute("aria-current")).toBe("true");
      expect(getByRole(container, "link", "首頁").getAttribute("aria-current")).toBeNull();
    });

    it("導覽列只用新名稱：「照顧資源」「常見問題」，沒有舊的「照護資源」「常見問題 QA」，也沒有「LINE 小幫手」", async () => {
      route.pathname = "/";
      await render();
      const top = container.querySelector("header")!;
      expect(queryAllByRole(top, "link").some((a) => a.getAttribute("href") === "/help" && a.textContent === "常見問題")).toBe(true);
      expect(queryAllByRole(top, "link", "LINE 小幫手")).toHaveLength(0);
      expect(getByRole(top, "link", "照顧資源").getAttribute("href")).toBe("/resources");
      getByRole(top, "button", /照顧資源選單$/);
      expect(top.textContent).not.toContain("照護資源");
      expect(top.textContent).not.toContain("QA");
      expect(top.textContent).not.toContain("@ Taiwan");
    });

    it("標誌讀作「TW iSupport」，副標是「失智照顧幫幫我」，點它回首頁", async () => {
      route.pathname = "/resources";
      await render();
      const logo = getByRole(container, "link", /^TW iSupport/);
      expect(logo.getAttribute("href")).toBe("/");
      expect(logo.textContent).toContain("失智照顧幫幫我");
    });

    it("還沒登入的訪客，導覽列右側有「登入」「免費註冊」，登入後換成「會員資料」", async () => {
      route.pathname = "/";
      await render();
      expect(getByRole(container, "link", "登入").getAttribute("href")).toBe("/login");
      expect(getByRole(container, "link", "免費註冊").getAttribute("href")).toBe("/register");
      await act(async () => root.render(<Navbar user={{ emailAddress: "a@example.com" }} careMenu={careMenu} />));
      expect(queryAllByRole(container, "link", "免費註冊")).toHaveLength(0);
      expect(getByRole(container, "link", "會員資料").getAttribute("href")).toBe("/member");
    });

    describe("導覽列右側的順序：登入貼著免費註冊、後台連結貼著會員資料", () => {
      const util = () => container.querySelector<HTMLElement>(".tw-util")!;
      const tabwrap = () => container.querySelector<HTMLElement>(".tw-tabwrap")!;
      const utilNames = () => [...util().children].map((el) => el.textContent);

      // spectra-scenario: navbar-navigation / Guest desktop header
      it("還沒登入的訪客，右側由左到右是「登入」「免費註冊」，登入在最靠近註冊標籤的位置，整個導覽列沒有連到 LINE 的連結", async () => {
        route.pathname = "/";
        await render();
        expect(utilNames()).toEqual(["登入"]);
        expect(container.querySelector("header")!.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
        // 登入是右側連結區的最後一個，緊接著就是放「免費註冊」的標籤區
        expect(util().lastElementChild).toBe(getByRole(util(), "link", "登入"));
        expect(util().nextElementSibling).toBe(tabwrap());
        expect(getByRole(tabwrap(), "link", "免費註冊").getAttribute("href")).toBe("/register");
        // 整個導覽列的 DOM 順序（Tab 順序）也一樣：登入 → 免費註冊
        const header = container.querySelector("header")!;
        // 手機抽屜裡也有登入，只看抽屜以外的
        const outsideDrawer = queryAllByRole(header, "link")
          .filter((a) => !a.closest("#tw-drawer"))
          .map((a) => a.textContent)
          .filter((t) => ["登入", "免費註冊"].includes(t ?? ""));
        expect(outsideDrawer).toEqual(["登入", "免費註冊"]);
      });

      // spectra-scenario: navbar-navigation / Signed-in desktop header
      // spectra-scenario: navbar-navigation / Signed-in desktop header / utility links by user type
      it("管理員登入後，右側由左到右是「管理後台」「研究助理後台」，最後一個後台連結緊接「會員資料」，沒有「LINE 小幫手」", async () => {
        route.pathname = "/";
        await render({ emailAddress: "admin@example.com", isAdmin: true, isResearchStaff: false });
        expect(utilNames()).toEqual(["管理後台", "研究助理後台"]);
        expect(queryAllByRole(container, "link", "LINE 小幫手")).toHaveLength(0);
        expect(container.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
        expect(util().lastElementChild).toBe(getByRole(util(), "link", "研究助理後台"));
        expect(util().nextElementSibling).toBe(tabwrap());
        expect(getByRole(tabwrap(), "link", "會員資料").getAttribute("href")).toBe("/member");
      });

      // spectra-scenario: navbar-navigation / Signed-in desktop header / utility links by user type
      it("一般會員登入後，右側沒有任何連結，只有「會員資料」標籤，整個導覽列沒有連到 LINE 的連結", async () => {
        route.pathname = "/";
        await render({ emailAddress: "caregiver@example.com", isAdmin: false, isResearchStaff: false });
        expect(utilNames()).toEqual([]);
        expect(container.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
        expect(getByRole(tabwrap(), "link", "會員資料")).toBeTruthy();
      });

      it("手機版的漢堡選單：沒登入有「登入」，免費註冊標籤放在選單按鈕旁，抽屜裡沒有第二個註冊連結", async () => {
        route.pathname = "/";
        await render();
        await act(async () => getByRole(container, "button", "開啟選單").click());
        const drawer = container.querySelector<HTMLElement>("#tw-drawer")!;
        expect(getByRole(drawer, "link", "登入").getAttribute("href")).toBe("/login");
        expect(queryAllByRole(drawer, "link", "免費註冊")).toHaveLength(0);
        expect(getByRole(tabwrap(), "button", "關閉選單")).toBeTruthy();
        expect(getByRole(tabwrap(), "link", "免費註冊")).toBeTruthy();
      });

      // spectra-scenario: navbar-navigation / Guest mobile drawer
      it("手機版的漢堡選單：訪客的最後一項是「登入」，沒有「LINE 小幫手」，也沒有連到 LINE 的連結", async () => {
        route.pathname = "/";
        await render();
        await act(async () => getByRole(container, "button", "開啟選單").click());
        const drawer = container.querySelector<HTMLElement>("#tw-drawer")!;
        const names = Array.from(drawer.querySelectorAll("a, button")).map((el) => el.textContent?.trim());
        expect(names.at(-1)).toBe("登入");
        expect(names).not.toContain("LINE 小幫手");
        expect(drawer.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
      });
    });

    describe("導覽列的後台入口", () => {
      const util = () => container.querySelector<HTMLElement>(".tw-util")!;
      const links = () => queryAllByRole(util(), "link").map((a) => a.textContent);

      it("研究助理（不是管理員）看得到「研究助理後台」連到 /research，看不到「管理後台」", async () => {
        route.pathname = "/";
        await render({ emailAddress: "staff@example.com", isAdmin: false, isResearchStaff: true });
        expect(getByRole(util(), "link", "研究助理後台").getAttribute("href")).toBe("/research");
        expect(queryAllByRole(util(), "link", "管理後台")).toHaveLength(0);
      });

      it("管理員在「管理後台」旁邊也看得到「研究助理後台」", async () => {
        route.pathname = "/";
        await render({ emailAddress: "admin@example.com", isAdmin: true, isResearchStaff: false });
        expect(getByRole(util(), "link", "管理後台").getAttribute("href")).toBe("/admin");
        expect(getByRole(util(), "link", "研究助理後台").getAttribute("href")).toBe("/research");
        expect(links().indexOf("研究助理後台")).toBe(links().indexOf("管理後台") + 1);
      });

      it("一般使用者看不到任何後台入口，也沒有指向 /research 或 /admin 的連結", async () => {
        route.pathname = "/";
        await render({ emailAddress: "caregiver@example.com", isAdmin: false, isResearchStaff: false });
        expect(links()).not.toContain("管理後台");
        expect(links()).not.toContain("研究助理後台");
        expect(container.querySelector('a[href="/research"], a[href="/admin"]')).toBeNull();
      });

      it("還沒登入的訪客看不到任何後台入口", async () => {
        route.pathname = "/";
        await render(null);
        expect(container.querySelector('a[href="/research"], a[href="/admin"]')).toBeNull();
      });

      it("手機版的漢堡選單裡，研究助理也找得到「研究助理後台」", async () => {
        route.pathname = "/";
        await render({ emailAddress: "staff@example.com", isAdmin: false, isResearchStaff: true });
        await act(async () => getByRole(container, "button", "開啟選單").click());
        const drawer = container.querySelector<HTMLElement>("#tw-drawer")!;
        expect(getByRole(drawer, "link", "研究助理後台").getAttribute("href")).toBe("/research");
      });
    });

    describe("導覽列「照顧資源」展開選單", () => {
      // 「照顧資源」本身是連結；旁邊的小箭頭是另一顆按鈕，名稱隨狀態變成「展開／收合照顧資源選單」
      const trigger = () => getByRole(container, "button", /照顧資源選單$/);

      it("「照顧資源」是通往照顧資源頁的連結，旁邊另有一顆小箭頭按鈕負責展開選單（有 aria-expanded 與 aria-label）", async () => {
        route.pathname = "/";
        await render();
        const nav = getByRole(container, "navigation", "主選單");
        const link = getByRole(nav, "link", "照顧資源");
        expect(link.getAttribute("href")).toBe("/resources");
        expect(queryAllByRole(nav, "button", "照顧資源")).toHaveLength(0);
        // 連結與箭頭按鈕是兄弟，按鈕不在連結裡面
        expect(link.contains(trigger())).toBe(false);
        expect(trigger().getAttribute("aria-label")).toBe("展開照顧資源選單");
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
        // 點連結文字不會展開選單
        await act(async () => link.click());
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
        await act(async () => trigger().click());
        expect(trigger().getAttribute("aria-label")).toBe("收合照顧資源選單");
        expect(trigger().getAttribute("aria-expanded")).toBe("true");
        await act(async () => trigger().click());
        expect(trigger().getAttribute("aria-label")).toBe("展開照顧資源選單");
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
      });

      it("手機版的漢堡選單裡，「照顧資源」也是連結", async () => {
        route.pathname = "/";
        await render();
        const drawer = container.querySelector("#tw-drawer") as HTMLElement;
        expect(drawer.querySelector('a[href="/resources"]')!.textContent).toBe("照顧資源");
      });

      it("點開小箭頭，看得到「錢與補助」連結與雙北服務的名稱；再按 Esc 就收起來，焦點回到小箭頭", async () => {
        route.pathname = "/";
        await render();
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
        // 收起時，選單裡的連結不在可讀、可 Tab 的範圍
        expect(queryAllByRole(container, "link", "錢與補助")).toHaveLength(0);

        await act(async () => trigger().click());
        expect(trigger().getAttribute("aria-expanded")).toBe("true");
        const menu = getByRole(container, "region", "照顧資源選單");
        expect(getByRole(menu, "link", "錢與補助").getAttribute("href")).toBe("/resources/goal/money");
        expect(getByRole(menu, "link", "確認是不是失智").getAttribute("href")).toBe("/resources/goal/diagnosis");
        expect(getByRole(menu, "link", "居家服務").getAttribute("href")).toBe("/resources/item/home-care");
        expect(getByRole(menu, "link", "失智共照中心名單").getAttribute("href")).toBe("/resources/centers");
        expect(getByRole(menu, "link", /^照顧資源/).getAttribute("href")).toBe("/resources");

        trigger().focus();
        await act(async () => {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        });
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
        expect(queryAllByRole(container, "link", "錢與補助")).toHaveLength(0);
        expect(document.activeElement).toBe(trigger());
      });

      it("選單右欄的類別名稱與左欄用同一個詞：「錢與補助」「預防走失」，沒有舊的「經濟補助」「防走失」", async () => {
        route.pathname = "/";
        await render();
        await act(async () => trigger().click());
        const menu = getByRole(container, "region", "照顧資源選單");
        expect(menu.textContent).not.toContain("經濟補助");
        expect(menu.textContent).not.toMatch(/(^|[^預])防走失/);
        expect(queryAllByRole(menu, "link", "預防走失").length).toBeGreaterThanOrEqual(2);
        expect(queryAllByRole(menu, "link", "錢與補助").length).toBeGreaterThanOrEqual(2);
      });

      it("點選單裡的連結後選單收起來", async () => {
        route.pathname = "/";
        await render();
        await act(async () => trigger().click());
        await act(async () => getByRole(getByRole(container, "region", "照顧資源選單"), "link", "預防走失").click());
        expect(trigger().getAttribute("aria-expanded")).toBe("false");
      });

      describe("怎麼打開的，就怎麼收起", () => {
        // 真的滑鼠點擊的 detail 是 1；程式或鍵盤（Enter、空白鍵）觸發的 click，detail 是 0。
        const mouseClick = (el: Element) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        const keyClick = (el: Element) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
        const mouseEnter = (el: Element) => el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
        const mouseLeave = (el: Element) => el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
        const isOpen = () => trigger().getAttribute("aria-expanded") === "true";
        const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
        /** 模擬裝置有沒有 hover：電腦滑鼠有，手機平板沒有。 */
        const setHover = (canHover: boolean) =>
          vi.stubGlobal("matchMedia", (q: string) => ({ matches: canHover && q.includes("hover: hover"), media: q }));

        beforeEach(() => {
          vi.useFakeTimers();
          route.pathname = "/";
        });
        afterEach(() => vi.useRealTimers());

        it("用滑鼠點箭頭打開後，滑鼠移開選單，約 120 毫秒後就收起（不會固定住）", async () => {
          setHover(true);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => mouseEnter(item));
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);
          expect(trigger().getAttribute("aria-label")).toBe("收合照顧資源選單");

          await act(async () => mouseLeave(item));
          await wait(60);
          expect(isOpen(), "滑鼠剛離開，還有時間跨過中間的空隙").toBe(true);
          await wait(100);
          expect(isOpen()).toBe(false);
          expect(trigger().getAttribute("aria-label")).toBe("展開照顧資源選單");
          expect(queryAllByRole(container, "link", "錢與補助")).toHaveLength(0);
        });

        it("滑鼠滑過就打開；移到選單裡面不會收；移開後才收；移開又馬上回來就不收", async () => {
          setHover(true);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => mouseEnter(item));
          expect(isOpen()).toBe(true);

          await act(async () => mouseLeave(item));
          await wait(60);
          await act(async () => mouseEnter(item));
          await wait(300);
          expect(isOpen(), "120 毫秒內回到選單，不收").toBe(true);

          await act(async () => mouseLeave(item));
          await wait(200);
          expect(isOpen()).toBe(false);
        });

        it("滑鼠滑過已經展開時，點一下箭頭不會把選單收掉；再點一下才收", async () => {
          setHover(true);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => mouseEnter(item));
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(false);
        });

        it("用鍵盤打開的（在箭頭上按 Enter），滑鼠滑過再移開也不會收；按 Esc、或再按一次箭頭才收", async () => {
          setHover(true);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => keyClick(trigger()));
          expect(isOpen()).toBe(true);

          await act(async () => mouseEnter(item));
          await act(async () => mouseLeave(item));
          await wait(500);
          expect(isOpen(), "鍵盤打開後，滑鼠移開不收").toBe(true);

          trigger().focus();
          await act(async () => {
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          });
          expect(isOpen()).toBe(false);

          await act(async () => keyClick(trigger()));
          expect(isOpen()).toBe(true);
          await act(async () => keyClick(trigger()));
          expect(isOpen(), "再按一次箭頭就收").toBe(false);
        });

        it("滑鼠滑過打開後，改用鍵盤在箭頭上按 Enter：看到展開就收起", async () => {
          setHover(true);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => mouseEnter(item));
          await act(async () => keyClick(trigger()));
          expect(isOpen(), "鍵盤按箭頭：看到展開就收起").toBe(false);
        });

        it("觸控裝置（沒有 hover）：點箭頭展開，假的滑鼠移開事件不會收，點外面就收起", async () => {
          setHover(false);
          await render();
          const item = trigger().closest("li")!;
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);

          // 手機瀏覽器點別處時會補送滑鼠離開事件，不能因此收掉
          await act(async () => mouseLeave(item));
          await wait(500);
          expect(isOpen()).toBe(true);

          // 點選單裡面不算外面
          await act(async () => getByRole(container, "region", "照顧資源選單").dispatchEvent(new Event("pointerdown", { bubbles: true })));
          expect(isOpen()).toBe(true);

          // 點頁面其他地方
          await act(async () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
          expect(isOpen()).toBe(false);
          expect(trigger().getAttribute("aria-label")).toBe("展開照顧資源選單");
        });

        it("觸控裝置：再點一次箭頭收起；點選單裡的連結也收起", async () => {
          setHover(false);
          await render();
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(false);

          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);
          await act(async () => mouseClick(getByRole(getByRole(container, "region", "照顧資源選單"), "link", "預防走失")));
          expect(isOpen()).toBe(false);
        });

        it("展開時選單可讀、收起時選單不可讀（inert），跟著 aria-expanded 一起變", async () => {
          setHover(true);
          await render();
          const region = () => container.querySelector<HTMLElement>("#tw-care-menu")!;
          expect(region().hasAttribute("inert")).toBe(true);
          await act(async () => mouseClick(trigger()));
          expect(isOpen()).toBe(true);
          expect(region().hasAttribute("inert")).toBe(false);
          await act(async () => mouseLeave(trigger().closest("li")!));
          await wait(200);
          expect(isOpen()).toBe(false);
          expect(region().hasAttribute("inert")).toBe(true);
        });
      });
    });
  });
});

describe("Navbar member tour and the research flow", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    research.enabled = true;
    research.demographics = false;
    route.pathname = "/resources";
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    delete (window as unknown as { __researchDone?: boolean }).__researchDone;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderWithProfile(profile: Record<string, unknown>) {
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => profile })));
    await act(async () => {
      root.render(<Navbar user={{ emailAddress: "caregiver@example.com" }} />);
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it("waits for the consent answer before showing the tour", async () => {
    await renderWithProfile({ tourDone: false, researchConsentGranted: null });

    expect(container.textContent).not.toContain("tour overlay");

    await act(async () => {
      (window as unknown as { __researchDone?: boolean }).__researchDone = true;
      window.dispatchEvent(new Event("research:done"));
    });

    expect(container.textContent).toContain("tour overlay: member");
  });

  it("shows the tour at once when consent was already answered", async () => {
    await renderWithProfile({ tourDone: false, researchConsentGranted: false });

    expect(container.textContent).toContain("tour overlay: member");
  });

  it("shows the tour when the research flow finished before the profile loaded", async () => {
    (window as unknown as { __researchDone?: boolean }).__researchDone = true;

    await renderWithProfile({ tourDone: false, researchConsentGranted: null });

    expect(container.textContent).toContain("tour overlay: member");
  });

  it("shows the tour without waiting when the research flow is switched off", async () => {
    research.enabled = false;

    await renderWithProfile({ tourDone: false, researchConsentGranted: null });

    expect(container.textContent).toContain("tour overlay: member");
  });

  it("keeps waiting while demographics are partly answered", async () => {
    research.demographics = true;

    await renderWithProfile({
      tourDone: false,
      researchConsentGranted: true,
      ageBracket: "50-59",
      gender: "female",
      educationLevel: "college",
      city: null,
      occupation: null,
    });

    expect(container.textContent).not.toContain("tour overlay");
  });

  it("never covers the consent document", async () => {
    await renderWithProfile({ tourDone: false, researchConsentGranted: null });

    route.pathname = "/research-consent";
    await act(async () => {
      window.dispatchEvent(new Event("research:done"));
    });

    expect(container.textContent).not.toContain("tour overlay");
  });

  it("登入註冊各頁不跳首次導覽（訪客第一次來）；換到一般頁才跳", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({}) })));
    for (const p of ["/login", "/register", "/forgot-password", "/reset-password/abc", "/verify-email"]) {
      localStorage.removeItem("iSupport_visited");
      route.pathname = p;
      await act(async () => {
        root.render(<Navbar user={null} />);
        await Promise.resolve();
      });
      expect(container.textContent, p).not.toContain("tour overlay");
    }
    route.pathname = "/resources";
    await act(async () => {
      root.render(<Navbar user={null} />);
      await Promise.resolve();
    });
    expect(container.textContent).toContain("tour overlay: visitor");
  });

  it("isTourFreePath：首頁、同意書、登入註冊各頁、加入研究不導覽，其他頁照常", () => {
    for (const p of ["/", "/research-consent", "/login", "/register", "/reset-password/t1", "/verify-email", "/join"])
      expect(isTourFreePath(p), p).toBe(true);
    for (const p of ["/resources", "/modules", "/member", "/loginx", "/joinx"])
      expect(isTourFreePath(p), p).toBe(false);
  });

  it("keeps the tour hidden once it is done", async () => {
    await renderWithProfile({ tourDone: true, researchConsentGranted: null });

    await act(async () => {
      window.dispatchEvent(new Event("research:done"));
    });

    expect(container.textContent).not.toContain("tour overlay");
  });
});
