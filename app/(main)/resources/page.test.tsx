/** @vitest-environment jsdom */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getByRole, queryAllByRole } from "@/components/ui/test-role";
import { LTC_APPLY, NTPC_APPLY } from "@/lib/care/services";
import ResourcesPage from "./page";

function render() {
  const box = document.createElement("div");
  box.innerHTML = renderToStaticMarkup(<ResourcesPage />);
  return box;
}

const GOALS: Array<[RegExp, string]> = [
  [/^找人照顧家人/, "/resources/goal/care"],
  [/^家人正在住院/, "/resources/goal/hospital"],
  [/^錢與補助/, "/resources/goal/money"],
  [/^預防走失/, "/resources/goal/wandering"],
  [/^照顧者的心理支持/, "/resources/goal/support"],
  [/^預先安排/, "/resources/goal/planning"],
];

describe("照顧資源頁（新版）", () => {
  it("照顧者打開照顧資源頁，先看到「確認是不是失智」，再看到三組共六個入口，每個都通往自己的頁面", () => {
    const page = render();
    expect(getByRole(page, "heading", "照顧資源").tagName).toBe("H1");
    expect(getByRole(page, "link", /^確認是不是失智/).getAttribute("href")).toBe("/resources/goal/diagnosis");
    expect(queryAllByRole(page, "heading").filter((h) => h.tagName === "H2").map((h) => h.textContent)).toEqual([
      "安排誰來照顧",
      "費用與安全",
      "照顧者自己、往後的安排",
      "已經確定要申請長照？",
    ]);
    for (const [name, href] of GOALS) expect(getByRole(page, "link", name).getAttribute("href"), String(name)).toBe(href);
    // 沒有一張連到全部照顧資源清單
    expect(queryAllByRole(page, "link").filter((a) => a.getAttribute("href") === "/resources/all")).toEqual([]);
  });

  it("其他頁的「返回照顧資源」連結用 /resources#confirmed，頁面上要找得到這個位置，裡面正是六個入口", () => {
    const page = render();
    const anchor = page.querySelector("#confirmed")!;
    expect(anchor).toBeTruthy();
    expect(queryAllByRole(anchor, "link").map((a) => a.getAttribute("href"))).toEqual(GOALS.map(([, h]) => h));
  });

  it("已經確定要申請長照的人，在頁面最下面看到三顆並排的按鈕：其他縣市撥 1966、臺北市與新北市線上申請（另開分頁）", () => {
    const page = render();
    const apply = page.querySelector("#apply")!;
    const tel = getByRole(apply, "link", "撥打 1966 申請");
    expect(tel.getAttribute("href")).toBe("tel:1966");
    expect(tel.getAttribute("target")).toBeNull();
    for (const [name, url] of [["臺北市線上申請", LTC_APPLY], ["新北市線上申請", NTPC_APPLY]]) {
      const a = getByRole(apply, "link", name);
      expect(a.getAttribute("href"), name).toBe(url);
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
    expect(apply.textContent).toContain("其他縣市");
    // 申請區塊在六個入口之後
    const goal = getByRole(page, "link", /^預先安排/);
    expect(goal.compareDocumentPosition(apply) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("頁面用新的用語，沒有舊的「照護資源」「防走失」「還沒確診」，也沒有站內導向句和課程類的詞，插圖都標成裝飾", () => {
    const page = render();
    const text = page.textContent ?? "";
    for (const w of ["照護資源", "還沒確診", "在下方", "在上方", "課程", "上課", "教材", "學習", "長輩"]) expect(text, w).not.toContain(w);
    expect(text).not.toMatch(/(^|[^預])防走失/);
    const imgs = [...page.querySelectorAll("img")];
    expect(imgs.length).toBe(2);
    for (const img of imgs) expect(img.getAttribute("alt")).toBe("");
  });
});
