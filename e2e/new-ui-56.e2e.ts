import { expect, test, type Page } from "@playwright/test";

// 換新 UI 第 ⑤⑥ 步（問答與結果、全部資源與單項、共照名單、登入註冊、會員）的瀏覽器驗收。
// 每個測試名稱是一句研究者看得懂的話，一律用「角色＋名稱」找元素。
// 這幾條都不靠資料庫：外部資源清單與要登入的流程（登入成功、註冊成功、會員頁內容）改由元件測試驗收。
test.beforeEach(async ({ page }) => {
  // 第一次來的訪客會先看到首次導覽的遮罩，擋住點擊（導覽窗本身由 guest-resources.e2e.ts 驗收）
  await page.addInitScript(() => localStorage.setItem("iSupport_visited", "1"));
});

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const cityGroup = (page: Page) => page.getByRole("group", { name: "家人住的縣市" });

test("回答問題的人，一次看到一題與進度，選了答案才能按「下一題」", async ({ page }) => {
  await page.goto("/resources/check");
  await expect(page.getByRole("heading", { level: 1, name: "回答幾題，找出下一步" })).toBeVisible();
  await expect(page.getByText("第 1 題（最多 6 題）")).toBeVisible();
  const next = page.getByRole("button", { name: "下一題" });
  await expect(next).toBeDisabled();
  await page.getByRole("radio", { name: "還沒申請長照" }).check();
  await expect(next).toBeEnabled();
  await expect(page.getByRole("button", { name: "跳過這題" })).toBeVisible();
  await next.click();
  await expect(page.getByText("第 2 題（最多 6 題）")).toBeVisible();
  await page.getByRole("button", { name: "上一題" }).click();
  await expect(page.getByRole("radio", { name: "還沒申請長照" })).toBeChecked();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("結果頁的縣市在頁首用按鈕切換，換成新北市後主要按鈕跟著換、網址帶縣市，沒有「更改地區」", async ({ page }) => {
  await page.goto("/resources/result/8?city=taipei");
  await expect(page.getByRole("heading", { level: 1, name: "可以先提出長照申請，等待到府評估" })).toBeVisible();
  await expect(cityGroup(page).getByRole("button", { name: "臺北市" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "前往臺北市線上申請" })).toHaveAttribute("target", "_blank");
  await cityGroup(page).getByRole("button", { name: "新北市" }).click();
  await expect(page).toHaveURL(/\/resources\/result\/8\?city=newtaipei/);
  await expect(cityGroup(page).getByRole("button", { name: "新北市" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "前往新北市線上申請" })).toBeVisible();
  await expect(page.getByText("更改地區")).toHaveCount(0);
  // 「怎麼做」「接下來會發生什麼」是展開區，預設打開
  await expect(page.getByText("接下來會發生什麼")).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("結果頁是共照中心的人，選了行政區就列出附近的單位，之後還能改行政區", async ({ page }) => {
  await page.goto("/resources/result/4?city=taipei");
  await page.getByLabel("行政區").selectOption("大安區");
  await expect(page.getByRole("heading", { level: 3, name: /國泰/ })).toBeVisible();
  await page.getByLabel("行政區").selectOption("北投區");
  await expect(page.getByRole("link", { name: /^撥打 / }).first()).toBeVisible();
});

test("找資源的人在全部照顧資源用分類篩選，點進單項頁看到怎麼申請與每欄的官方出處，頁首可換縣市", async ({ page }) => {
  await page.goto("/resources/all");
  await expect(page.getByRole("heading", { level: 1, name: "全部照顧資源" })).toBeVisible();
  const byTopic = page.getByRole("group", { name: "依分類篩選" });
  await byTopic.getByRole("button", { name: "預防走失" }).click();
  await expect(byTopic.getByRole("button", { name: "預防走失" })).toHaveAttribute("aria-pressed", "true");
  await byTopic.getByRole("button", { name: "全部" }).click();
  await page.getByRole("link", { name: /^居家服務/ }).click();
  await expect(page).toHaveURL(/\/resources\/item\/home-care/);
  await expect(page.getByRole("heading", { level: 1, name: /居家服務/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "申請細節" })).toBeVisible();
  await expect(page.getByRole("link", { name: /衛福部長照專區/ }).first()).toHaveAttribute("target", "_blank");
  await cityGroup(page).getByRole("button", { name: "新北市" }).click();
  await expect(cityGroup(page).getByRole("button", { name: "新北市" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("目前地區：新北市")).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("找共照中心的人，在名單頁選新北市就看到 14 間，選其他縣市改撥 1966", async ({ page }) => {
  await page.goto("/resources/centers");
  await expect(page.getByRole("heading", { level: 1, name: "失智共照中心名單" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /臺北市的失智共照中心/ })).toBeVisible();
  await cityGroup(page).getByRole("button", { name: "新北市" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "新北市的失智共照中心（14 間）" })).toBeVisible();
  await cityGroup(page).getByRole("button", { name: "其他縣市" }).click();
  await expect(page.getByRole("link", { name: /撥打 1966/ }).first()).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("要登入的人在登入頁看到全站導覽列，可以改用信箱登入或去註冊、忘記密碼", async ({ page, isMobile }) => {
  await page.goto("/login");
  // 全站導覽列：電腦是攤開的主選單，手機是右上角的選單按鈕
  if (isMobile) await expect(page.getByRole("button", { name: "開啟選單" })).toBeVisible();
  else await expect(page.getByRole("navigation", { name: "主選單" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "會員登入" })).toBeVisible();
  await expect(page.getByRole("button", { name: "使用 LINE 登入" })).toBeVisible();
  const toggle = page.getByRole("button", { name: "用信箱登入" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "收起信箱登入" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("電子信箱")).toBeVisible();
  await expect(page.getByLabel("密碼")).toBeVisible();
  await page.getByRole("link", { name: "忘記密碼？" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "忘記密碼" })).toBeVisible();
  await expect(page.getByRole("button", { name: "寄送重設連結" })).toBeVisible();
  await page.getByRole("link", { name: "返回登入頁" }).click();
  await page.getByRole("link", { name: "免費註冊" }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: "建立帳號" })).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
});

test("要註冊的人先選身份，沒選就按 LINE 註冊會被提醒；選了一般民眾才會問學習原因", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "使用 LINE 註冊" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "請先選擇您的身份" })).toBeVisible();
  await expect(page.getByRole("group", { name: "學習原因" })).toHaveCount(0);
  await page.getByRole("radio", { name: /一般民眾/ }).check();
  await expect(page.getByRole("group", { name: "學習原因" })).toBeVisible();
  await page.getByRole("radio", { name: /家庭照顧者/ }).check();
  await page.getByRole("button", { name: "用信箱註冊" }).click();
  await expect(page.getByLabel("電子信箱")).toBeVisible();
  await expect(page.getByLabel("密碼")).toHaveAttribute("minlength", "8");
  await expect(page.getByRole("button", { name: "建立帳號" })).toBeVisible();
});

test("點到失效的驗證信連結，會看到原因和重寄驗證信的表單", async ({ page }) => {
  await page.goto("/verify-email?status=expired");
  await expect(page.getByRole("heading", { level: 1, name: "連結已過期" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重寄驗證信" })).toBeVisible();
  await expect(page.getByRole("link", { name: "返回首頁" })).toHaveAttribute("href", "/");
  await page.goto("/verify-email?status=verified");
  await expect(page.getByRole("heading", { level: 1, name: "驗證成功" })).toBeVisible();
  await expect(page.getByRole("link", { name: "前往登入" })).toHaveAttribute("href", "/login");
});

test("沒登入的人打開會員專區，會被帶到登入頁", async ({ page }) => {
  await page.goto("/member");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { level: 1, name: "會員登入" })).toBeVisible();
});
