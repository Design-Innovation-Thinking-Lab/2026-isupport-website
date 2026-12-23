import { expect, test, type Page } from "@playwright/test";

// 研究者 2026-11-18 核准的目標頁改版（追溯表第 2、24、14 項）驗收。測試名稱是一句研究者看得懂的話，一律用「角色＋名稱」找元素。
const skipTour = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem("iSupport_visited", "1"));
};

/** 區塊標題停在導覽列與進度條下面，沒有被蓋住（容許 2px 誤差）。 */
async function headingClearOfTopBars(page: Page, name: string) {
  const h2 = page.getByRole("heading", { level: 2, name });
  await expect(h2).toBeInViewport();
  const header = await page.getByRole("banner").first().boundingBox();
  const box = await h2.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 2);
  const bar = page.getByRole("navigation", { name: "本頁進度" });
  if (await bar.isVisible()) {
    const b = await bar.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(b!.y + b!.height - 2);
  }
}

test("懷疑家人失智、住臺北的照顧者，在「看神經內科或精神科」卡上按「找附近的失智共照中心」，就跳到同一頁的共照中心名單，標題沒被頂部的列蓋住", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/diagnosis");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "臺北市：看神經內科或精神科" }) });
  await card.getByRole("link", { name: "找附近的失智共照中心" }).click();
  await page.waitForTimeout(1200);
  await headingClearOfTopBars(page, "附近的失智共照中心");
  // 縣市是臺北市，行政區選單列的是臺北市的區
  await expect(page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "臺北市" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("行政區").locator("option", { hasText: "大安區" })).toHaveCount(1);
  await expect(page).toHaveURL(/#g-units$/);
});

test("家人住新北市的照顧者，在「到共照中心檢查與診斷」卡上按「找附近的失智共照中心」，跳到名單時行政區換成新北市的區", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/diagnosis");
  await page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "新北市" }).click();
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "新北市：到共照中心檢查與診斷" }) });
  await card.getByRole("link", { name: "找附近的失智共照中心" }).click();
  await page.waitForTimeout(1200);
  await headingClearOfTopBars(page, "附近的失智共照中心");
  await expect(page.getByLabel("行政區").locator("option", { hasText: "板橋區" })).toHaveCount(1);
  await expect(page.getByLabel("行政區").locator("option", { hasText: "大安區" })).toHaveCount(0);
});

test("使用者開啟「減少動態」時，按「找附近的失智共照中心」直接跳到名單，不做平滑捲動", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipTour(page);
  await page.goto("/resources/goal/diagnosis");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "臺北市：看神經內科或精神科" }) });
  await card.getByRole("link", { name: "找附近的失智共照中心" }).click();
  // 沒有平滑捲動：不用等，下一個畫面就已經到了
  await headingClearOfTopBars(page, "附近的失智共照中心");
});

test("想找人說說話的照顧者，打開心理支持頁就同時看到家庭照顧者關懷專線和安心專線 1925 的說明，兩支都能直接撥打", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/support");
  const call = page.getByRole("region", { name: "想找人說說話：打電話" });
  await expect(call.getByRole("heading", { level: 3, name: /家庭照顧者關懷專線/ })).toBeVisible();
  await expect(call.getByRole("heading", { level: 3, name: /安心專線 1925/ })).toBeVisible();
  await expect(call.getByText("有心理壓力或情緒困擾時可以打，24 小時、全年無休、免付費。")).toBeVisible();
  await expect(call.getByRole("link", { name: "撥打 1925" })).toHaveAttribute("href", "tel:1925");
  await expect(call.getByRole("link", { name: "撥打 0800-507-272" })).toHaveAttribute("href", "tel:0800507272");
  // 新北市也一樣
  await page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "新北市" }).click();
  await expect(call.getByRole("link", { name: "撥打 1925" })).toBeVisible();
});

test("錢與補助頁的「住宿式機構補助」按「看住進照顧機構的補助」，到找人照顧頁並自動打開「住進照顧機構」那一類", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/money");
  await page.getByRole("link", { name: /看住進照顧機構的補助/ }).click();
  await expect(page).toHaveURL(/\/resources\/goal\/care#care-stay$/);
  await expect(page.locator("details#care-stay")).toHaveAttribute("open", "");
});
