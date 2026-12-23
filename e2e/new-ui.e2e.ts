import { expect, test, type Page } from "@playwright/test";

// 新版 UI（TW iSupport）的瀏覽器驗收。每個測試名稱是一句研究者看得懂的話，一律用「角色＋名稱」找元素。
const skipTour = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem("iSupport_visited", "1"));
};
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// 「照顧資源」是導覽列上的連結；頁尾也有同名連結，所以要限定在「主選單」裡找。
// 展開選單也在主選單裡，標題同樣叫「照顧資源」，所以取第一個（導覽列上的那個連結）。
const navResources = (page: Page) => page.getByRole("navigation", { name: "主選單" }).getByRole("link", { name: "照顧資源", exact: true }).first();
// 連結旁的小箭頭按鈕，名稱是「展開照顧資源選單」，展開後變「收合照顧資源選單」。
const menuArrow = (page: Page) => page.getByRole("button", { name: /照顧資源選單$/ });

test("訪客在導覽列點「照顧資源」就到照顧資源頁", async ({ page, isMobile }) => {
  await skipTour(page);
  await page.goto("/help");
  if (isMobile) {
    await page.getByRole("button", { name: "開啟選單" }).click();
    await page.locator("#tw-drawer").getByRole("link", { name: "照顧資源", exact: true }).click();
  } else {
    await expect(navResources(page)).toHaveAttribute("href", "/resources");
    await navResources(page).click();
  }
  await expect(page).toHaveURL(/\/resources$/);
  await expect(page.getByRole("heading", { level: 1, name: "照顧資源" })).toBeVisible();
  // 到了頁面，選單不留在展開狀態
  if (!isMobile) {
    await expect(menuArrow(page)).toHaveAttribute("aria-expanded", "false");
    await expect(navResources(page)).toHaveAttribute("aria-current", "true");
  }
});

test("用鍵盤 Tab 到「照顧資源」連結就展開選單，再按 Tab 先到小箭頭、再進選單", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機沒有展開選單");
  await skipTour(page);
  await page.goto("/");
  const menu = page.getByRole("region", { name: "照顧資源選單" });
  for (let i = 0; i < 8 && !(await navResources(page).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(navResources(page)).toBeFocused();
  await expect(menuArrow(page)).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(menuArrow(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("link", { name: /^照顧資源/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menuArrow(page)).toBeFocused();
  await expect(menuArrow(page)).toHaveAttribute("aria-expanded", "false");
});

test("點「照顧資源」旁的箭頭展開選單，按 Esc 收起，焦點回到箭頭", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機沒有展開選單，用右上角的選單");
  await skipTour(page);
  await page.goto("/");
  const trigger = menuArrow(page);
  const menu = page.getByRole("region", { name: "照顧資源選單" });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(menu.getByRole("link", { name: "錢與補助" }).first()).toBeHidden();

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(menu.getByRole("link", { name: "錢與補助" }).first()).toBeVisible();
  await expect(menu.getByRole("link", { name: "失智共照中心名單" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(menu.getByRole("link", { name: "錢與補助" }).first()).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("用滑鼠點「照顧資源」旁的箭頭展開，把滑鼠移到頁面中間，選單會自己收起來", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機沒有滑鼠，觸控另有一條");
  await skipTour(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const trigger = menuArrow(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(trigger).toHaveAttribute("aria-label", "收合照顧資源選單");
  await page.mouse.move(20, 400);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toHaveAttribute("aria-label", "展開照顧資源選單");
  await expect(page.getByRole("region", { name: "照顧資源選單" }).getByRole("link", { name: "錢與補助" }).first()).toBeHidden();
});

test("用鍵盤打開「照顧資源」選單後，滑鼠在旁邊移進移出不會收；按 Esc 才收", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機沒有展開選單");
  await skipTour(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const trigger = menuArrow(page);
  for (let i = 0; i < 8 && !(await navResources(page).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  // 滑鼠移到選單裡、再移到頁面中間
  await page.getByRole("region", { name: "照顧資源選單" }).getByRole("link", { name: "失智共照中心名單" }).hover();
  await page.mouse.move(20, 400);
  await page.waitForTimeout(400);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test.describe("觸控裝置（沒有 hover）", () => {
  test.use({ hasTouch: true, viewport: { width: 1280, height: 800 } });

  test("用手指點「照顧資源」旁的箭頭展開，點頁面其他地方就收起來", async ({ page, isMobile }) => {
    test.skip(isMobile, "手機寬度導覽列收進漢堡選單，沒有這顆箭頭");
    await skipTour(page);
    await page.goto("/");
    const canHover = await page.evaluate(() => matchMedia("(hover: hover)").matches);
    test.skip(canHover, "這個瀏覽器的觸控模擬仍回報有 hover，無法驗收");
    const trigger = menuArrow(page);
    await trigger.tap();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.touchscreen.tap(20, 400);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    // 再點箭頭展開、再點一次箭頭收起
    await trigger.tap();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await trigger.tap();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

// 電腦版右側由左到右：登入、免費註冊（LINE 小幫手 2026-12-11 起只放會員資料頁）。登入緊貼免費註冊標籤，中間沒有別的東西。
for (const width of [1100, 1150, 1199, 1280]) {
  test(`電腦寬度 ${width}px 的訪客，導覽列右側由左到右是「登入」「免費註冊」，沒有 LINE 小幫手，登入緊貼註冊標籤`, async ({ page, isMobile }) => {
    test.skip(isMobile, "手機專案另有窄版檢查");
    await skipTour(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const bar = page.getByRole("banner").first();
    await expect(bar.getByRole("link", { name: "LINE 小幫手" })).toHaveCount(0);
    const login = (await bar.getByRole("link", { name: /登入$/ }).first().boundingBox())!;
    const register = (await bar.getByRole("link", { name: "免費註冊" }).boundingBox())!;
    expect(login.x + login.width).toBeLessThanOrEqual(register.x);
    expect(register.x - (login.x + login.width), "登入與註冊標籤之間只有一小段間距").toBeLessThanOrEqual(40);
    // 登入與註冊標籤之間沒有其他可點的東西
    const between = await page.evaluate(
      ({ from, to, y }) => {
        const found = new Set<string>();
        for (let x = from + 1; x < to; x += 2) {
          const el = document.elementFromPoint(x, y);
          const hit = el?.closest("a, button");
          if (hit) found.add(hit.textContent?.trim() ?? "");
        }
        return [...found];
      },
      { from: login.x + login.width, to: register.x, y: login.y + login.height / 2 },
    );
    expect(between).toEqual([]);
    expect(register.x + register.width).toBeLessThanOrEqual(width);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  });
}

test("訪客在選單裡點「預防走失」，直接到預防走失頁，選單跟著收起", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機沒有展開選單");
  await skipTour(page);
  await page.goto("/");
  await menuArrow(page).click();
  await page.getByRole("region", { name: "照顧資源選單" }).getByRole("link", { name: "預防走失" }).first().click();
  await expect(page).toHaveURL(/\/resources\/goal\/wandering/);
  await expect(menuArrow(page)).toHaveAttribute("aria-expanded", "false");
});

test("第一次來的訪客看到新樣式的歡迎視窗，聚光燈最後停在三張入口卡", async ({ page }) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "歡迎來到 TW iSupport" })).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  // 按鈕與進度點都夠大（至少 44px 高），字不小於 16px
  for (const name of ["跳過", "下一步 →", "第 3 頁"]) expect((await dialog.getByRole("button", { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await dialog.locator(".tw-tour-body p").evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);

  for (const title of ["照顧資源", "照顧指南", "常見問題", "準備好了嗎？"]) {
    await dialog.getByRole("button", { name: "下一步 →" }).click();
    await expect(dialog.getByRole("heading", { name: title })).toBeVisible({ timeout: 5000 });
  }
  await dialog.getByRole("button", { name: "開始使用 →" }).click();
  await expect(dialog).toBeHidden();

  // 三張入口卡浮在黑幕上方（點得到），關閉按鈕在黑幕上方
  const cards = [/^覺得家人怪怪的/, /^家人已確診失智/, /^不知道\s*從哪裡開始/];
  for (const name of cards) await expect(page.getByRole("link", { name })).toBeVisible();
  const onTop = await page.evaluate(() => {
    const list = document.querySelector(".care-entry-list")!;
    return [...list.querySelectorAll("a.tw-ecard, a")].slice(0, 3).map((a) => {
      const r = a.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.min(r.left + 20, innerWidth - 1), Math.min(Math.max(r.top + 20, 0), innerHeight - 1));
      return !!hit && list.contains(hit);
    });
  });
  expect(onTop).toEqual([true, true, true]);
  const close = page.getByRole("button", { name: "關閉 ×" });
  await expect(close).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  await close.click();
  await expect(close).toBeHidden();
});

test("歡迎視窗打開時焦點在視窗裡，按 Tab 不會跑到背後的頁面，按 Esc 關掉後焦點回到原處", async ({ page }) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "歡迎來到 TW iSupport" })).toBeVisible();
  const inside = () => dialog.evaluate((d) => d.contains(document.activeElement));
  expect(await inside()).toBe(true);
  // 往後、往前各按 12 次 Tab，焦點始終在視窗裡
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await inside(), `往後第 ${i + 1} 次 Tab`).toBe(true);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await inside(), `往前第 ${i + 1} 次 Tab`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // 開啟前焦點不在任何元素上，關掉後移到頁面主要內容
  await expect(page.getByRole("main")).toBeFocused();
});

test("第一次來的訪客在其他頁看到逐步說明框：新樣式、不超出畫面，每一步都框得到導覽列上的東西", async ({ page, isMobile }) => {
  await page.goto("/resources/goal/care");
  const pop = page.locator(".driver-popover.tw-tour-pop");
  await expect(pop).toBeVisible();
  const vp = page.viewportSize()!;
  for (let step = 0; step < 3; step++) {
    await expect(pop.locator(".driver-popover-progress-text")).toHaveText(`${step + 1} / 3`);
    await page.waitForTimeout(450);
    const b = (await pop.boundingBox())!;
    expect(b.x, `第 ${step + 1} 步左緣`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `第 ${step + 1} 步右緣`).toBeLessThanOrEqual(vp.width);
    expect(b.y, `第 ${step + 1} 步上緣`).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, `第 ${step + 1} 步下緣`).toBeLessThanOrEqual(vp.height);
    // 被框住的東西看得到、有大小（手機沒有展開的導覽列，改框漢堡選單按鈕）
    const lit = (await page.locator(".driver-active-element").boundingBox())!;
    expect(lit.width).toBeGreaterThan(0);
    expect(lit.height).toBeGreaterThan(0);
    if (step === 1) expect(await page.locator(".driver-active-element").getAttribute("aria-label") ?? "").toBe(isMobile ? "開啟選單" : "");
    expect(await pop.locator(".driver-popover-description").evaluate((d) => parseFloat(getComputedStyle(d).fontSize))).toBeGreaterThanOrEqual(16);
    expect((await pop.locator(".driver-popover-footer button").last().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    await pop.locator(".driver-popover-footer button").last().click();
  }
  await expect(pop).toBeHidden();
});

test("第一次來的訪客在首頁看到新站名 TW iSupport、大標和三張入口卡，不用左右捲動", async ({ page }) => {
  await skipTour(page);
  await page.goto("/");
  await expect(page).toHaveTitle("TW iSupport — 失智照顧幫幫我");
  await expect(page.getByRole("link", { name: /^TW iSupport/ }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /關於家人失智/ })).toBeVisible();
  for (const name of [/^覺得家人怪怪的/, /^家人已確診失智/, /^不知道\s*從哪裡開始/]) await expect(page.getByRole("link", { name })).toBeVisible();
  await expect(page.getByRole("link", { name: /LINE 失智症小幫手/ }).first()).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("照顧者在照顧資源頁挑「找人照顧家人」，直接到那一頁；頁面不用左右捲動", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources");
  await expect(page.getByRole("heading", { level: 1, name: "照顧資源" })).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: /^找人照顧家人/ }).click();
  await expect(page).toHaveURL(/\/resources\/goal\/care/);
});

test("使用者開啟「減少動態」時，首頁照片停在第一張、不輪播", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipTour(page);
  await page.goto("/");
  const shown = page.locator(".tw-photo.is-on");
  await expect(shown).toHaveCount(1);
  const first = await shown.getAttribute("alt");
  await page.waitForTimeout(5600);
  await expect(page.locator(".tw-photo.is-on")).toHaveAttribute("alt", first!);
});

// 導覽列的四個項目、登入、免費註冊標籤原本（含 LINE 小幫手時）最少要約 1030px 才放得下；中間寬度改用漢堡選單，不縮字、不拿掉項目。
for (const width of [860, 900, 950, 1024, 1099]) {
  test(`平板寬度 ${width}px 的訪客，導覽列用漢堡選單，首頁不用左右捲動`, async ({ page, isMobile }) => {
    test.skip(isMobile, "手機專案另有窄版檢查");
    await skipTour(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "開啟選單" })).toBeVisible();
    await expect(page.getByRole("link", { name: "免費註冊", exact: true })).toBeVisible();
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  });
}

test("往下捲到頁面中段，導覽列仍固定在畫面頂端，「照顧資源」按得到", async ({ page, isMobile }) => {
  await skipTour(page);
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(200);
  const bar = await page.getByRole("banner").first().boundingBox();
  expect(bar!.y).toBe(0);
  if (!isMobile) await expect(navResources(page)).toBeInViewport();
  else await expect(page.getByRole("button", { name: "開啟選單" })).toBeInViewport();
});

test("電腦寬度 1100px 的訪客，導覽列全部攤開、沒有漢堡選單，標籤不超出頁面邊界", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機專案另有窄版檢查");
  await skipTour(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "開啟選單" })).toBeHidden();
  const tab = await page.getByRole("link", { name: "免費註冊", exact: true }).boundingBox();
  expect(tab!.x + tab!.width).toBeLessThanOrEqual(1100);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});
