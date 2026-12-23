import { expect, test } from "@playwright/test";

// A first-time caregiver, not signed in, finds the long-term care hotline
// from the homepage. Each test starts with empty browser storage, so the
// welcome tour appears just as it does for a real first visit.
test("first-time visitor reaches care resources without signing in", async ({ page, isMobile }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "歡迎來到 TW iSupport" })).toBeVisible();

  await page.getByRole("button", { name: "跳過" }).click();
  await expect(page.getByRole("heading", { name: "歡迎來到 TW iSupport" })).toBeHidden();

  if (isMobile) {
    await page.getByRole("button", { name: "開啟選單" }).click();
    await page.locator("#tw-drawer").getByRole("link", { name: "照顧資源", exact: true }).click();
  } else {
    // 導覽列的「照顧資源」本身是連結，點了就進照顧資源頁
    await page.getByRole("navigation", { name: "主選單" }).getByRole("link", { name: "照顧資源", exact: true }).click();
  }

  await expect(page).toHaveURL(/\/resources$/);
  await expect(page.getByRole("heading", { level: 1, name: "照顧資源" })).toBeVisible();
  // The entry page offers the hotline directly (application buttons at the bottom).
  await expect(page.locator('a[href="tel:1966"]').first()).toBeVisible();

  // 全部照顧資源在導覽列展開選單的「從服務類別找」；手機沒有展開選單，直接前往
  if (isMobile) {
    await page.goto("/resources/all");
  } else {
    await page.getByRole("button", { name: /照顧資源選單$/ }).click();
    await page.getByRole("region", { name: "照顧資源選單" }).getByRole("link", { name: /^從服務類別找/ }).click();
  }
  await expect(page).toHaveURL(/\/resources\/all$/);
  await expect(page.getByRole("heading", { level: 1, name: "全部照顧資源" })).toBeVisible();
  await expect(page.getByText("目前尚無照顧資源")).toHaveCount(0);

  await expect(page.getByRole("heading", { name: "衛福部長照服務網（撥打 1966）" })).toBeVisible();
  const hotlineLink = page.locator('a[href="https://1966.gov.tw/"]');
  await expect(hotlineLink).toBeVisible();
  await expect(hotlineLink).toHaveAttribute("target", "_blank");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(pageErrors).toEqual([]);
});
