import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { cleanupE2e, createE2eAccounts } from "./support/study-db-runner";
import {
  E2E_FORM_IMPORT_SECRET,
  E2E_PASSWORD,
  E2E_RESEARCH_CONTACT,
  e2eStudyId,
} from "./support/test-env";

// 院長團隊收案的完整流程：研究團隊匯入前測資料 → 受測者綁定帳號 → 會員頁看到研究區塊
// → 研究助理記電話並開啟後測 → 受測者看到帶研究編號的後測連結 → 助理下載名單。
//
// desktop 與 phone 兩個 project 都跑，各用自己的研究編號與帳號（E2E-F01-DESKTOP／E2E-F01-PHONE），
// 可以同時進行。資料只寫本機 e2e 資料庫，結束時只刪這兩個帳號與這個編號的資料。
// 登入走真的登入頁（用信箱登入），帳號由測試在本機資料庫建好，產品程式沒有任何測試用後門。
//
// 前提：build 時要帶 NEXT_PUBLIC_POSTTEST_FORM_URL，見 e2e/support/test-env.ts。

test.describe.configure({ mode: "serial" });

const STUDY_NAME = "測試受測者";
const STUDY_PHONE = "0900-000-678";
const PHONE_LAST3 = "678";
const CALL_NOTE = "e2e 測試通話：提醒受測者本週繼續聽有聲書";

let projectName: string;
let studyId: string;
let participantContext: BrowserContext;
let staffContext: BrowserContext;
let adminContext: BrowserContext;
let participantPage: Page;
let staffPage: Page;
let adminPage: Page;

async function signInThroughLoginPage(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "用信箱登入" }).click();
  await page.getByRole("textbox", { name: "電子信箱" }).fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  // 登入成功會離開登入頁（密碼比對較慢，兩個 project 同時登入時給 20 秒）
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

async function openSignedInContext(browser: Browser, testInfo: TestInfo, email: string) {
  const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const context = await browser.newContext({ viewport, userAgent, isMobile, hasTouch, deviceScaleFactor });
  const page = await context.newPage();
  await signInThroughLoginPage(page, email);
  return { context, page };
}

test.beforeAll(async ({ browser }, testInfo) => {
  projectName = testInfo.project.name;
  studyId = e2eStudyId(projectName);

  // 建帳號要啟動資料庫子行程、兩個帳號各登入一次；兩個 project 同時跑、機器忙的時候，預設 30 秒不夠
  test.setTimeout(120_000);
  // 先清掉這個 project 上一輪留下的資料（--repeat-each 或中途當掉時），帳號信箱才不會撞名
  cleanupE2e(projectName);
  const { participant, staff, admin } = createE2eAccounts(projectName);

  const [participantSession, staffSession, adminSession] = await Promise.all([
    openSignedInContext(browser, testInfo, participant.email),
    openSignedInContext(browser, testInfo, staff.email),
    openSignedInContext(browser, testInfo, admin.email),
  ]);
  ({ context: participantContext, page: participantPage } = participantSession);
  ({ context: staffContext, page: staffPage } = staffSession);
  ({ context: adminContext, page: adminPage } = adminSession);
});

test.afterEach(async ({}, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus) return;
  for (const [name, page] of [["participant", participantPage], ["staff", staffPage], ["admin", adminPage]] as const) {
    if (!page || page.isClosed()) continue;
    await testInfo.attach(`${name}-screenshot`, { body: await page.screenshot(), contentType: "image/png" });
  }
});

test.afterAll(async () => {
  await participantContext?.close();
  await staffContext?.close();
  await adminContext?.close();
  if (projectName) cleanupE2e(projectName);
});

test("匯入端沒有帶密鑰時，前測資料進不來", async ({ request }) => {
  const body = { values: { 研究編號: studyId, 姓名: STUDY_NAME, 聯絡電話: STUDY_PHONE } };

  const noSecret = await request.post("/api/research/form-import", { data: body });
  expect(noSecret.status()).toBe(401);

  const wrongSecret = await request.post("/api/research/form-import", {
    data: body,
    headers: { Authorization: "Bearer wrong-secret" },
  });
  expect(wrongSecret.status()).toBe(401);
});

test("研究團隊匯入前測資料後，助理在名單上看到這位受測者還沒綁定帳號", async ({ request }) => {
  const response = await request.post("/api/research/form-import", {
    // 研究編號故意帶空白與小寫：匯入時會整理成大寫、無空白
    data: {
      values: { 研究編號: ` ${studyId.toLowerCase()} `, 姓名: STUDY_NAME, 聯絡電話: STUDY_PHONE },
      submittedAt: new Date().toISOString(),
    },
    headers: { Authorization: `Bearer ${E2E_FORM_IMPORT_SECRET}` },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ studyId, created: true });

  await staffPage.goto("/research");
  await expect(staffPage.getByRole("heading", { level: 1, name: "受測者追蹤" })).toBeVisible();
  const row = staffPage.getByRole("row", { name: new RegExp(studyId) });
  await expect(row).toBeVisible();
  await expect(row.getByRole("cell", { name: "未綁定" })).toBeVisible();
  // 名單多一欄「近 7 天使用天數」，未綁定的人沒有天數
  await expect(staffPage.getByRole("columnheader", { name: "近 7 天使用天數" })).toBeVisible();
  await expect(row.getByRole("cell", { name: "—", exact: true }).first()).toBeVisible();
});

test("另一位受測者誤填同一個研究編號時，前測資料不會蓋掉原本那位，名單上標出編號重複", async ({ request }) => {
  const response = await request.post("/api/research/form-import", {
    // 電話不同，視為另一個人；姓名與電話都是假資料
    data: { values: { 研究編號: studyId, 姓名: "重複測試者", 聯絡電話: "0900-000-999" } },
    headers: { Authorization: `Bearer ${E2E_FORM_IMPORT_SECRET}` },
  });
  expect(response.status()).toBe(409);
  expect(await response.json()).toEqual({ error: "study_id_conflict", studyId });

  await staffPage.goto("/research");
  const row = staffPage.getByRole("row", { name: new RegExp(studyId) });
  await expect(row).toContainText(STUDY_NAME);
  await expect(row).not.toContainText("重複測試者");
  await expect(row.getByText("編號重複")).toBeVisible();
});

// 兩個 project 各只有一個受測者帳號，同意狀態存在資料庫，所以「第一次看到同意視窗就按暫不參與」
// 與「之後重新同意並綁定」排成前後兩個測試，接著往下的測試都以綁定完成為前提。
const CONSENT_DIALOG = "邀請您參與研究";
const DECLINED_NOTICE = "您先前選擇不參與研究。若想加入，請按下方按鈕重新閱讀研究說明。";

test("受測者在研究同意視窗按暫不參與後，一般頁面不再跳視窗，加入研究頁仍能重新閱讀研究說明", async () => {
  await participantPage.goto("/join");
  await expect(participantPage.getByRole("heading", { level: 1, name: "加入研究" })).toBeVisible();

  const consent = participantPage.getByRole("dialog", { name: CONSENT_DIALOG });
  await expect(consent).toBeVisible();
  await consent.getByRole("button", { name: "暫不參與" }).click();
  await expect(consent).toBeHidden();

  // 一般頁面：頁面載入完成後，同意視窗不會再出現
  await participantPage.goto("/");
  await participantPage.waitForLoadState("networkidle");
  await expect(participantPage.getByRole("dialog", { name: CONSENT_DIALOG })).toHaveCount(0);

  // 加入研究頁：看得到說明句與重新閱讀研究說明的按鈕
  await participantPage.goto("/join");
  await expect(participantPage.getByText(DECLINED_NOTICE)).toBeVisible();
  await expect(participantPage.getByRole("button", { name: "重新閱讀研究說明" })).toBeVisible();
  await expect(participantPage.getByRole("dialog", { name: CONSENT_DIALOG })).toHaveCount(0);
});

test("按過暫不參與的受測者到加入研究頁重新同意，輸入研究編號與電話末三碼後加入研究，會員頁出現我的研究參與", async () => {
  await participantPage.goto("/join");
  await expect(participantPage.getByRole("heading", { level: 1, name: "加入研究" })).toBeVisible();

  await participantPage.getByRole("button", { name: "重新閱讀研究說明" }).click();
  const consent = participantPage.getByRole("dialog", { name: CONSENT_DIALOG });
  await expect(consent).toBeVisible();
  await consent.getByRole("button", { name: "我同意參與研究" }).click();
  await expect(consent).toBeHidden();
  await expect(participantPage.getByText(DECLINED_NOTICE)).toHaveCount(0);

  await participantPage.getByRole("textbox", { name: "研究編號" }).fill(studyId);
  await participantPage.getByRole("textbox", { name: "聯絡電話最後 3 碼" }).fill(PHONE_LAST3);
  await participantPage.getByRole("button", { name: "確認加入" }).click();

  // 綁定要等伺服器寫完資料才跳頁；整套 e2e 併行跑時機器忙，預設 5 秒不夠
  await expect(participantPage).toHaveURL(/\/member$/, { timeout: 20_000 });
  await expect(participantPage.getByRole("region", { name: "我的研究參與" })).toBeVisible();
});

test("受測者的會員頁最上方出現「我的研究參與」，此時還沒有後測", async () => {
  await participantPage.goto("/member");
  const panel = participantPage.getByRole("region", { name: "我的研究參與" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(`研究編號 ${studyId}`)).toBeVisible();
  await expect(panel.getByText(/已讀 \d+ \/ \d+ 篇/)).toBeVisible();
  await expect(panel.getByRole("heading", { name: "後測問卷" })).toHaveCount(0);
  await expect(panel.getByText(`研究團隊聯絡方式：${E2E_RESEARCH_CONTACT}`)).toBeVisible();
});

test("研究助理記一通電話並開啟後測，名單顯示這位受測者已綁定", async () => {
  await staffPage.goto("/research");
  await staffPage
    .getByRole("table")
    .getByRole("link", { name: studyId, exact: true })
    .click();
  await expect(staffPage.getByRole("heading", { level: 1 })).toContainText(studyId);

  await staffPage.getByRole("textbox", { name: "通話內容" }).fill(CALL_NOTE);
  await staffPage.getByRole("region", { name: "新增電話紀錄" }).getByRole("button", { name: "新增" }).click();
  await expect(staffPage.getByRole("status")).toHaveText("已新增");
  await expect(staffPage.getByText(CALL_NOTE)).toBeVisible();

  await staffPage.getByRole("button", { name: "開啟後測" }).click();
  await expect(staffPage.getByRole("status")).toHaveText("已開啟後測");
  await expect(staffPage.getByRole("button", { name: "標記完成" })).toBeVisible();

  await staffPage.goto("/research");
  const row = staffPage.getByRole("row", { name: new RegExp(studyId) });
  await expect(row.getByRole("cell", { name: "已綁定" })).toBeVisible();
  // 剛綁定的人是使用第 1 天：只顯示近 7 天使用天數，不加註解、不標紅
  const usageCell = row.getByRole("cell", { name: /^\d+ 天$/ });
  await expect(usageCell).toBeVisible();
  await expect(usageCell).not.toHaveClass(/adm-overdue/);
});

test("研究助理在詳細頁把受測者設為等待組，使用開始日自動填收案日加一個月，名單顯示等待中與開始日", async () => {
  await staffPage.goto("/research");
  await staffPage.getByRole("table").getByRole("link", { name: studyId, exact: true }).click();
  await expect(staffPage.getByRole("heading", { level: 1 })).toContainText(studyId);

  await staffPage.getByRole("combobox", { name: /組別/ }).selectOption("waitlist");
  const startDate = staffPage.getByRole("textbox", { name: /使用開始日/ });
  const value = await startDate.inputValue();
  // 收案日是今天（測試剛匯入前測資料），開始日自動填大約一個月後
  expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const daysAhead = (Date.parse(value) - Date.now()) / (24 * 60 * 60 * 1000);
  expect(daysAhead).toBeGreaterThan(26);
  expect(daysAhead).toBeLessThan(32);

  await staffPage.getByRole("region", { name: "組別與使用開始日" }).getByRole("button", { name: "儲存" }).click();
  await expect(staffPage.getByRole("status")).toHaveText("已儲存");

  await staffPage.goto("/research");
  const row = staffPage.getByRole("row", { name: new RegExp(studyId) });
  await expect(row.getByRole("cell", { name: "等待組" })).toBeVisible();
  const [, month, day] = value.split("-").map(Number);
  const waiting = row.getByRole("cell", { name: new RegExp(`^等待中，${month}/${day} 開始`) });
  await expect(waiting).toBeVisible();
  await expect(waiting).not.toHaveClass(/adm-overdue/);
});

test("後測開啟後，受測者的會員頁出現帶研究編號的後測連結", async () => {
  await participantPage.goto("/member");
  const panel = participantPage.getByRole("region", { name: "我的研究參與" });
  await expect(panel.getByRole("heading", { name: "後測問卷" })).toBeVisible();

  const link = panel.getByRole("link", { name: "填寫後測問卷" });
  await expect(link).toHaveAttribute("href", `https://forms.example.test/posttest?id=${encodeURIComponent(studyId)}`);
  // 連結只帶研究編號，不帶姓名與電話
  const href = (await link.getAttribute("href")) ?? "";
  expect(href).not.toContain(encodeURIComponent(STUDY_NAME));
  expect(href).not.toContain(PHONE_LAST3);
});

test("管理員下載受測者名單，檔案裡有這個研究編號", async () => {
  await adminPage.goto("/research");
  const downloadPromise = adminPage.waitForEvent("download");
  await adminPage.getByRole("region", { name: "下載資料" }).getByRole("link", { name: "受測者名單" }).click();
  const download = await downloadPromise;

  const path = await download.path();
  const csv = await readFile(path, "utf8");
  expect(csv).toContain(studyId);
});

test("研究助理看不到下載資料區，直接開下載網址也被擋下", async () => {
  await staffPage.goto("/research");
  await expect(staffPage.getByRole("heading", { level: 1, name: "受測者追蹤" })).toBeVisible();
  // 名單照常顯示，只有下載區不見
  await expect(staffPage.getByRole("row", { name: new RegExp(studyId) })).toBeVisible();
  await expect(staffPage.getByRole("region", { name: "下載資料" })).toHaveCount(0);
  await expect(staffPage.getByRole("link", { name: "受測者名單" })).toHaveCount(0);

  const response = await staffContext.request.get("/api/research/export/participants");
  expect(response.status()).toBe(403);
  expect(await response.text()).not.toContain(studyId);
});
