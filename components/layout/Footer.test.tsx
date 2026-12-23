/** @vitest-environment jsdom */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getByRole, queryAllByRole } from "@/components/ui/test-role";
import Footer from "./Footer";
import { LINE_URL } from "./line";

function render(isSignedIn = false) {
  const box = document.createElement("div");
  box.innerHTML = renderToStaticMarkup(<Footer isSignedIn={isSignedIn} />);
  return box;
}

describe("頁尾", () => {
  // spectra-scenario: line-helper-access / Footer for a guest
  it("訪客的頁尾選單只有照顧指南、常見問題、照顧資源，各自連到對的地方，沒有連到 LINE 的連結", () => {
    const footer = render(false);
    const nav = getByRole(footer, "navigation", "頁尾選單");
    const links = queryAllByRole(nav, "link").map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["照顧指南", "/modules"],
      ["常見問題", "/help"],
      ["照顧資源", "/resources"],
    ]);
    expect(footer.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
  });

  // spectra-scenario: line-helper-access / Footer for a signed-in user
  it("登入者的頁尾選單多一項最後的「LINE 失智症小幫手」，連到 LINE 加好友網址", () => {
    const nav = getByRole(render(true), "navigation", "頁尾選單");
    const links = queryAllByRole(nav, "link").map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["照顧指南", "/modules"],
      ["常見問題", "/help"],
      ["照顧資源", "/resources"],
      ["LINE 失智症小幫手", LINE_URL],
    ]);
  });

  it("頁尾的站名是「TW iSupport」、副標是「失智照顧幫幫我」，沒有舊名稱和舊的選單字樣", () => {
    const footer = render();
    const text = footer.textContent ?? "";
    expect(text).toContain("TW iSupport");
    expect(text).toContain("失智照顧幫幫我");
    expect(text).not.toContain("@ Taiwan");
    expect(text).not.toContain("照護資源");
    expect(text).not.toContain("說明 / FAQ");
  });

  it("資料來源、兩地專案負責人與聯絡方式、三校名稱都還在，Email 是可以點的連結", () => {
    const footer = render();
    const text = footer.textContent ?? "";
    expect(text).toContain("資料來源：世界衛生組織（WHO）iSupport ｜ 研究資源由科技部支持");
    for (const t of ["肖東霞教授", "Flinders University", "+61-8-82013419", "張佳琪教授", "臺北市信義區吳興街 250 號", "+886-2-27361661"]) expect(text, t).toContain(t);
    for (const m of ["lily.xiao@flinders.edu.au", "cchang@tmu.edu.tw", "m452112016@tmu.edu.tw"]) {
      expect(getByRole(footer, "link", m).getAttribute("href")).toBe(`mailto:${m}`);
    }
    expect(text).toContain("三校聯合");
    for (const u of ["臺北醫學大學", "國立臺灣科技大學", "元智大學"]) expect(text, u).toContain(u);
  });
});
