import { expect, test } from "@playwright/test";

// 照護資源入口的瀏覽器驗收。每個測試名稱是一句研究者看得懂的話。
// 每個測試開始前先記下「已經看過首次導覽」（localStorage iSupport_visited，和 new-ui.e2e.ts 一樣）：
// 導覽窗的遮罩（driver overlay）會蓋住整個畫面，第一次來的訪客在非首頁的頁面也會看到，點擊都會被它擋住而逾時。
// 2026-11-18 CI 的 4 條逾時就是這個原因；導覽窗本身的行為由 guest-resources.e2e.ts 驗收。
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("iSupport_visited", "1"));
});
const skipTour = async (page: import("@playwright/test").Page) => {
  await page.goto("/");
};

test("首頁第一屏問「現在遇到什麼問題」，三張入口卡各自通往對的頁面，手機上不用左右捲動", async ({ page }) => {
  await skipTour(page);
  await expect(page.getByRole("heading", { level: 1, name: /關於家人失智/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /覺得家人怪怪的\s*懷疑失智/ })).toHaveAttribute("href", "/resources/goal/diagnosis");
  await expect(page.getByRole("link", { name: /家人已確診失智/ })).toHaveAttribute("href", "/resources#confirmed");
  await expect(page.getByRole("link", { name: /不知道\s*從哪裡開始/ })).toHaveAttribute("href", "/resources/check");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("照顧資源頁最下面並排三顆申請按鈕：臺北市、新北市線上申請，其他縣市撥打 1966", async ({ page }) => {
  await page.goto("/resources");
  const apply = page.locator("#apply");
  await expect(apply.getByRole("link", { name: "臺北市線上申請" })).toHaveAttribute("target", "_blank");
  await expect(apply.getByRole("link", { name: "新北市線上申請" })).toHaveAttribute("target", "_blank");
  await expect(apply.getByRole("link", { name: "撥打 1966 申請" })).toHaveAttribute("href", "tel:1966");
});

test("找失智共照中心：選臺北市北投區後，看得到附近的單位和撥打按鈕", async ({ page }) => {
  await page.goto("/resources/goal/diagnosis");
  await page.getByRole("group", { name: "家人住的縣市" }).getByRole("button", { name: "臺北市" }).click();
  await page.getByLabel("行政區").selectOption("北投區");
  await expect(page.getByText("時間請來電確認").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /^撥打 / }).first()).toBeVisible();
});

test("從找人照顧進判斷題，不會被問有沒有確診，答完看到可以申請長照", async ({ page }) => {
  await page.goto("/resources/goal/care");
  await page.getByRole("link", { name: "回答幾題，看能不能申請長照" }).click();
  await expect(page).toHaveURL(/\/resources\/check\?from=care/);
  await page.getByLabel("還沒申請長照").check();
  await page.getByRole("button", { name: "下一題" }).click();
  await expect(page.getByText("家人有沒有確診失智？")).toHaveCount(0);
  await page.getByLabel("大部分需要").check();
  await page.getByRole("button", { name: "下一題" }).click();
  await page.getByLabel("否").check();
  await page.getByRole("button", { name: "下一題" }).click();
  await page.getByLabel("臺北市").check();
  await page.getByRole("button", { name: "看建議的下一步" }).click();
  await expect(page).toHaveURL(/\/resources\/result\/8\?city=taipei/);
  await expect(page.getByRole("heading", { level: 1, name: "可以先提出長照申請，等待到府評估" })).toBeVisible();
  // 回答摘要收在「你的回答」展開區裡，要先打開
  await page.getByText("你的回答", { exact: true }).click();
  await expect(page.getByText("已確診（在首頁選的）")).toBeVisible();
});

test("結果頁重新整理後，回答還在", async ({ page }) => {
  await page.goto("/resources/check?from=care");
  await page.getByLabel("還沒申請長照").check();
  await page.getByRole("button", { name: "下一題" }).click();
  await page.reload();
  await expect(page.getByText("洗澡、穿衣、上廁所、走路，家人需要別人幫忙嗎？")).toBeVisible();
});

test("找人照顧頁分三類，每項服務都有官方出處連結", async ({ page }) => {
  await page.goto("/resources/goal/care");
  const ways = page.getByRole("region", { name: "依家人在哪裡被照顧，分三類" });
  for (const t of ["請人到家裡照顧", "白天送到照顧單位", "住進照顧機構"]) await expect(ways.getByText(t, { exact: true })).toBeVisible();
  await ways.getByText("請人到家裡照顧", { exact: true }).click();
  await expect(page.getByRole("link", { name: /臺北市|衛福部/ }).first()).toHaveAttribute("target", "_blank");
});

test("家人正在住院的照顧者，從照護資源點進去就看到要向出院準備小組詢問什麼，不用先回答問題", async ({ page }) => {
  await page.goto("/resources");
  await page.getByRole("link", { name: /家人正在住院/ }).click();
  await expect(page).toHaveURL(/\/resources\/goal\/hospital/);
  await expect(page.getByRole("heading", { level: 1, name: "家人正在住院" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "先請醫院的出院準備小組協助申請長照" })).toBeVisible();
  await expect(page.getByRole("link", { name: "向出院準備小組詢問" })).toBeVisible();
  await expect(page.getByText("可以這樣開口")).toBeVisible();
  await expect(page.getByRole("heading", { name: "接下來會發生什麼" })).toBeVisible();
  // 沒有先選了才顯示內容的單選題
  await expect(page.locator('input[type="radio"]')).toHaveCount(0);
});

test("要看補助的照顧者，一進錢與補助就看到長照補助試算，選了等級和身分後數字立刻更新", async ({ page }) => {
  await page.goto("/resources");
  await page.getByRole("link", { name: /錢與補助/ }).click();
  await expect(page).toHaveURL(/\/resources\/goal\/money/);
  await expect(page.getByRole("heading", { name: "長照補助試算" })).toBeVisible();
  // 還沒選等級就先看到各等級的範圍，並有連到判斷題的連結
  await expect(page.getByText("每月額度（照顧及專業服務）：10,020～36,180 元")).toBeVisible();
  await expect(page.getByRole("link", { name: "先確認長照能不能申請" })).toHaveAttribute("href", "/resources/check?from=confirmed");
  await page.getByLabel("長照需要等級").selectOption("3");
  await page.getByLabel("以上都不是（一般戶，第三類）").check();
  await expect(page.getByText("日間照顧全日一天：840 元，自付 134 元")).toBeVisible();
  await page.getByLabel("家裡有聘外籍看護（額度是一般的 30%）").check();
  await expect(page.getByText("每月額度（照顧及專業服務）：4,638 元")).toBeVisible();
  // 其他補助一項一張，直接列出
  for (const t of ["中低收入老人特別照顧津貼", "身心障礙證明與補助", "長照輔具與居家無障礙改善", "身心障礙者輔具費用補助"]) await expect(page.getByRole("heading", { name: t })).toBeVisible();
});
