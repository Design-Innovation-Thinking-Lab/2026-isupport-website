import { expect, test, type Page } from "@playwright/test";

// 照顧資源 8 個目標頁的新版版型驗收。每個測試名稱是一句研究者看得懂的話，一律用「角色＋名稱」找元素。
const skipTour = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem("iSupport_visited", "1"));
};
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const PAGES: Array<[string, string]> = [
  ["foreign", "聘僱外籍看護"],
  ["diagnosis", "確認是不是失智"],
  ["care", "找人照顧家人"],
  ["hospital", "家人正在住院"],
  ["money", "錢與補助"],
  ["wandering", "防走失"],
  ["support", "照顧者的心理支持"],
  ["planning", "預先安排"],
];

for (const [slug, title] of PAGES) {
  test(`照顧者打開「${title}」頁，看到大標、本頁目錄和縣市按鈕，頁面不用左右捲動`, async ({ page }) => {
    await skipTour(page);
    await page.goto(`/resources/goal/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "本頁內容" })).toBeVisible();
    await expect(page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "臺北市" })).toHaveAttribute("aria-pressed", "true");
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  });
}

test("照顧者打開預防走失頁，點目錄的「可以先辦的事」就跳到那一區", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/wandering");
  await page.getByRole("navigation", { name: "本頁內容" }).getByRole("link", { name: "可以先辦的事" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "可以先辦的事" })).toBeInViewport();
});

test("找人照顧家人頁的目錄沒有編號，三類並列；外籍看護頁的目錄才有 1 到 4 的編號", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/care");
  const toc = page.getByRole("navigation", { name: "本頁內容" });
  await expect(toc.getByRole("link")).toHaveText(["請人到家裡照顧", "白天送到照顧單位", "住進照顧機構"]);
  await expect(toc.getByText("照申請順序看")).toHaveCount(0);
  await page.goto("/resources/goal/foreign");
  await expect(page.getByRole("navigation", { name: "本頁內容" }).getByText("照申請順序看")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "本頁內容" }).locator(".tw-no")).toHaveText(["1", "2", "3", "4"]);
});

test("捲過目錄後頂部出現進度條，接在導覽列下面、標出目前所在區；點目錄跳過去時標題不被蓋住", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/foreign");
  const bar = page.getByRole("navigation", { name: "本頁進度" });
  await expect(bar).toBeHidden();

  await page.getByRole("navigation", { name: "本頁內容" }).getByRole("link", { name: "怎麼申請" }).click();
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("link", { name: "怎麼申請" })).toHaveAttribute("aria-current", "location");
  await expect(bar.getByRole("link", { name: "誰可以申請" })).not.toHaveAttribute("aria-current", "location");
  await expect(bar.getByRole("progressbar", { name: "閱讀進度" })).toBeVisible();

  // 進度條在導覽列正下方，沒被蓋住；跳過去的區塊標題停在進度條下面
  await page.waitForTimeout(1200);
  const header = await page.getByRole("banner").first().boundingBox();
  const barBox = await bar.boundingBox();
  const h2 = await page.getByRole("heading", { level: 2, name: "怎麼申請" }).boundingBox();
  expect(barBox!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 2);
  expect(h2!.y).toBeGreaterThanOrEqual(barBox!.y + barBox!.height - 2);

  await bar.getByRole("button", { name: "↑ 回到頂端" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "聘僱外籍看護" })).toBeInViewport();
  await expect(bar).toBeHidden();
});

test("找人照顧頁的目錄點「住進照顧機構」，會跳過去並把那一類打開", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/care");
  await page.getByRole("navigation", { name: "本頁內容" }).getByRole("link", { name: "住進照顧機構" }).click();
  await expect(page.locator("details#care-stay")).toHaveAttribute("open", "");
});

test("使用者開啟「減少動態」時，目錄跳轉不用平滑捲動", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipTour(page);
  await page.goto("/resources/goal/foreign");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
});

test("照顧者在預先安排頁的最下面，看到「照顧累了的時候」和「照顧者的心理支持」按鈕，按下去到心理支持頁", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/planning");
  await expect(page.getByText("照顧累了的時候")).toBeVisible();
  await page.getByRole("link", { name: "照顧者的心理支持" }).click();
  await expect(page).toHaveURL(/\/resources\/goal\/support/);
  // 心理支持頁本身沒有這一行
  await expect(page.getByText("照顧累了的時候")).toHaveCount(0);
});

test("家人住新北市的照顧者，切到新北市後，頁面最下面的申請色帶換成「新北市線上申請」", async ({ page }) => {
  await skipTour(page);
  await page.goto("/resources/goal/hospital");
  const apply = page.locator("#apply");
  await expect(apply.getByRole("link", { name: "臺北市線上申請" })).toHaveAttribute("target", "_blank");
  await page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "新北市" }).click();
  await expect(apply.getByRole("link", { name: "新北市線上申請" })).toBeVisible();
  await expect(apply.getByRole("link", { name: "臺北市線上申請" })).toHaveCount(0);
  await page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "其他縣市" }).click();
  await expect(apply.getByRole("link", { name: "撥打 1966 申請" })).toHaveAttribute("href", "tel:1966");
  await expect(apply.getByRole("link", { name: /線上申請/ })).toHaveCount(0);
});
