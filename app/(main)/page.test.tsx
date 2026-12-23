/** @vitest-environment jsdom */

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getByRole, queryAllByRole } from "@/components/ui/test-role";

vi.mock("@/lib/db", () => ({ db: { lesson: { findMany: vi.fn(async () => []) } } }));
// auth 用一般函式而不是 vi.fn：vi.fn 會替回傳的 rejected promise 另掛一條沒人接的處理，讓「auth 失敗」的測試被誤判成未處理錯誤
const session = vi.hoisted(() => ({ value: null as { user: { id: string } } | null, fails: false }));
vi.mock("@/lib/auth", () => ({
  auth: async () => {
    if (session.fails) throw new Error("auth down");
    return session.value;
  },
}));
vi.mock("@/lib/lesson-access", () => ({
  canListenToLesson: () => false,
  getFirstFreeLessonId: vi.fn(async () => null),
}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/components/home/VideoCarousel", () => ({ default: () => <div data-testid="videos" /> }));
vi.mock("@/components/home/PosterCarousel", () => ({ default: () => <div data-testid="posters" /> }));
vi.mock("@/components/onboarding/TourModalDynamic", () => ({ default: () => <div data-testid="tour" /> }));

const { default: HomePage, metadata } = await import("./page");
const { LINE_URL } = await import("@/components/layout/line");

async function renderHome() {
  const box = document.createElement("div");
  box.innerHTML = renderToStaticMarkup(await HomePage());
  return box;
}

describe("首頁（新版）：問「現在遇到什麼問題」，三張入口卡", () => {
  beforeEach(() => {
    session.value = null;
    session.fails = false;
  });

  it("訪客一進首頁就看到唯一的大標「關於家人失智，現在遇到什麼問題？」和一句說明，沒有「在下方」這類導向句", async () => {
    const page = await renderHome();
    expect(queryAllByRole(page, "heading").filter((h) => h.tagName === "H1")).toHaveLength(1);
    expect(getByRole(page, "heading", "關於家人失智， 現在遇到什麼問題？")).toBeTruthy();
    expect(page.textContent).toContain("選一個最接近的狀況，看現在可以做的下一步。");
    expect(page.textContent).not.toContain("在下方");
    expect(page.textContent).toContain("TW iSupport ― 失智照顧幫幫我");
  });

  it("三張入口卡各自通往對的頁面：確認失智、已確診的資源、問答；導覽窗的聚光燈框住的正是這三張卡", async () => {
    const page = await renderHome();
    const cards: Array<[RegExp, string]> = [
      [/^覺得家人怪怪的 懷疑失智/, "/resources/goal/diagnosis"],
      [/^家人已確診失智/, "/resources#confirmed"],
      [/^不知道 從哪裡開始/, "/resources/check"],
    ];
    for (const [name, href] of cards) expect(getByRole(page, "link", name).getAttribute("href"), String(name)).toBe(href);
    expect(getByRole(page, "link", /看怎麼確認/)).toBeTruthy();
    expect(getByRole(page, "link", /看能用的資源/)).toBeTruthy();
    expect(getByRole(page, "link", /開始回答/)).toBeTruthy();

    const spot = page.querySelector(".care-entry-list")!;
    expect(spot).toBeTruthy();
    expect(queryAllByRole(spot, "link").map((a) => a.getAttribute("href"))).toEqual(cards.map(([, h]) => h));
  });

  it("首頁用新名稱 TW iSupport：標題、「關於 TW iSupport」；三校只寫字、沒有舊站名", async () => {
    const page = await renderHome();
    expect((metadata.title as { absolute: string }).absolute).toBe("TW iSupport — 失智照顧幫幫我");
    expect(JSON.stringify(metadata)).not.toContain("iSupport @ Taiwan");
    expect(getByRole(page, "heading", /^關於\s*TW iSupport$/)).toBeTruthy();
    expect(page.textContent).not.toContain("@ Taiwan");
    expect(page.textContent).toContain("臺北醫學大學");
    expect(page.textContent).toContain("國立臺灣科技大學");
    expect(page.textContent).toContain("元智大學");
    expect(page.textContent).toContain("三校聯合");
  });

  const LINE_CARD_BODY =
    "免費註冊並登入後，可以加入「LINE 失智症小幫手」好友。小幫手由 AI 自動回覆，隨時可以詢問照顧上的問題，內容僅供參考，身體狀況與用藥請洽醫師或護理師。";

  // spectra-scenario: homepage-about-section / Guest LINE card leads to registration
  // spectra-scenario: homepage-about-section / Guest LINE card leads to registration / LINE card by sign-in state
  // spectra-scenario: homepage-about-section / About section is visible on homepage
  it("訪客在首頁關於區看到「會員專屬 LINE 失智症小幫手」卡，點了到註冊頁（同分頁），全頁沒有連到 LINE 的連結", async () => {
    const page = await renderHome();
    const card = getByRole(page, "link", /會員專屬 LINE 失智症小幫手/);
    expect(card.getAttribute("href")).toBe("/register");
    expect(card.hasAttribute("target")).toBe(false);
    expect(getByRole(card, "heading", "會員專屬 LINE 失智症小幫手")).toBeTruthy();
    expect(card.textContent).toContain(LINE_CARD_BODY);
    expect(card.textContent).toContain("免費註冊後加入 →");
    expect(card.textContent).not.toContain("加入 LINE 小幫手 →");
    expect(page.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
  });

  // spectra-scenario: homepage-about-section / Signed-in LINE card opens add-friend page in new tab
  // spectra-scenario: homepage-about-section / Signed-in LINE card opens add-friend page in new tab / LINE card by sign-in state
  it("已登入的人在首頁關於區按「會員專屬 LINE 失智症小幫手」卡，在新分頁開 LINE 加好友頁，卡上寫「加入 LINE 小幫手 →」", async () => {
    session.value = { user: { id: "7" } };
    const page = await renderHome();
    const card = getByRole(page, "link", /會員專屬 LINE 失智症小幫手/);
    expect(card.getAttribute("href")).toBe(LINE_URL);
    expect(card.getAttribute("target")).toBe("_blank");
    expect(card.getAttribute("rel")).toBe("noopener noreferrer");
    expect(getByRole(card, "heading", "會員專屬 LINE 失智症小幫手")).toBeTruthy();
    expect(card.textContent).toContain(LINE_CARD_BODY);
    expect(card.textContent).toContain("加入 LINE 小幫手 →");
    expect(card.textContent).not.toContain("免費註冊後加入 →");
  });

  // spectra-scenario: line-helper-access / No site copy claims human or professional replies
  it("首頁不再說小幫手是「即時支援」「專業協助」或「聯繫我們的團隊」", async () => {
    for (const value of [null, { user: { id: "7" } }]) {
      session.value = value;
      const text = (await renderHome()).textContent ?? "";
      for (const w of ["即時支援", "專業協助", "聯繫我們"]) expect(text, `${value ? "登入" : "訪客"}：${w}`).not.toContain(w);
    }
  });

  it("首頁 auth() 失敗時，LINE 卡照訪客版顯示，頁面不出錯", async () => {
    session.fails = true;
    const page = await renderHome();
    expect(getByRole(page, "link", /會員專屬 LINE 失智症小幫手/).getAttribute("href")).toBe("/register");
    expect(page.querySelector(`a[href="${LINE_URL}"]`)).toBeNull();
  });

  it("首頁不再有「直接申請長照」小連結，也沒有課程、上課、教材、學習這類詞", async () => {
    const page = await renderHome();
    expect(queryAllByRole(page, "link", /直接申請長照/)).toHaveLength(0);
    page.querySelectorAll("script").forEach((s) => s.remove()); // 結構化資料不是畫面上的字
    for (const w of ["課程", "上課", "教材", "學習"]) expect(page.textContent, w).not.toContain(w);
  });

  it("每張圖都有替代文字或明確標成裝飾：照片說明「示意照片」，入口卡插圖是裝飾", async () => {
    const page = await renderHome();
    const imgs = [...page.querySelectorAll("img")];
    expect(imgs.length).toBeGreaterThanOrEqual(6);
    for (const img of imgs) expect(img.hasAttribute("alt"), img.outerHTML.slice(0, 80)).toBe(true);
    const photos = imgs.filter((i) => (i.getAttribute("src") ?? "").includes("photo"));
    expect(photos).toHaveLength(3);
    for (const p of photos) expect(p.getAttribute("alt")).toMatch(/^示意照片：/);
    const card = getByRole(page, "link", /^覺得家人怪怪的/);
    expect(card.querySelector("img")!.getAttribute("alt")).toBe("");
  });

  it("首頁下半部的影片、有聲書、推廣海報、結構化資料都還在，組織名稱是 TW iSupport", async () => {
    const page = await renderHome();
    expect(page.querySelector('[data-testid="tour"]')).toBeTruthy();
    expect(page.querySelector('[data-testid="videos"]')).toBeTruthy();
    expect(page.querySelector('[data-testid="posters"]')).toBeTruthy();
    expect(getByRole(page, "heading", "照顧指南")).toBeTruthy();
    expect(getByRole(page, "heading", "推廣海報")).toBeTruthy();
    const ld = JSON.parse(page.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(ld.name).toBe("TW iSupport");
  });
});
