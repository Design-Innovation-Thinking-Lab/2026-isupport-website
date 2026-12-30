import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 會員專區要登入、要資料庫，本機沒有資料庫就跑不了瀏覽器驗收，所以這裡用元件測試：
// 假的登入狀態與假的資料庫資料，驗證畫面上的標題、清單、連結與按鈕。
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  signOut: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  participantFind: vi.fn(),
  lessonCount: vi.fn(),
  completedCount: vi.fn(),
  pageViewFindMany: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error("REDIRECT:" + to);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth, signOut: mocks.signOut }));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.findUnique },
    learningProgress: { findMany: mocks.findMany, count: mocks.completedCount },
    participant: { findUnique: mocks.participantFind },
    lesson: { count: mocks.lessonCount },
    pageView: { findMany: mocks.pageViewFindMany },
  },
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/components/feedback/LogoutFeedbackModal", () => ({ default: () => null }));

const { default: MemberPage } = await import("./page");
const { LINE_URL } = await import("@/components/layout/line");

const user = (profile: object | null) => ({ id: 7, emailAddress: "carer@example.com", phoneNumber: null, profile });
const progress = (id: number, title: string, status: string, lastPlaybackPosition: number | null = null) => ({
  id,
  lessonId: 100 + id,
  status,
  lastPlaybackPosition,
  lesson: { title, module: { id: 1, title: "認識失智症", position: 1 } },
});

describe("會員專區", () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ user: { id: "7" } });
    mocks.findUnique.mockReset();
    mocks.findMany.mockReset().mockResolvedValue([]);
    mocks.participantFind.mockReset().mockResolvedValue(null);
    mocks.lessonCount.mockReset().mockResolvedValue(29);
    mocks.completedCount.mockReset().mockResolvedValue(0);
    mocks.pageViewFindMany.mockReset().mockResolvedValue([]);
    mocks.redirect.mockClear();
  });

  const html = async () => renderToStaticMarkup(await MemberPage());

  it("沒有密碼的帳號看得到設定信箱和密碼的入口，有密碼的看不到", async () => {
    mocks.findUnique.mockResolvedValue({ ...user(null), passwordDigest: null });
    expect(await html()).toContain('href="/set-password"');
    mocks.findUnique.mockResolvedValue({ ...user(null), passwordDigest: "digest" });
    expect(await html()).not.toContain('href="/set-password"');
  });

  it("沒登入的人被帶到登入頁，不查資料庫", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(MemberPage()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("帳號已不存在也帶回登入頁", async () => {
    mocks.findUnique.mockResolvedValue(null);
    await expect(MemberPage()).rejects.toThrow("REDIRECT:/login");
  });

  it("頁首是唯一的 h1：信箱前段當名字、旁邊寫一般民眾，下面是信箱", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toMatch(/<h1[^>]*>carer<span[^>]*>一般民眾<\/span><\/h1>/);
    expect(out).toContain("carer@example.com");
  });

  it("LINE 登入的人頁首用 LINE 名稱，優先於信箱前段", async () => {
    mocks.findUnique.mockResolvedValue({ ...user(null), lineDisplayName: "小美" });
    const out = await html();
    expect(out).toMatch(/<h1[^>]*>小美/);
    expect(out).not.toMatch(/<h1[^>]*>carer/);
  });

  it("沒有閱讀紀錄時寫尚無紀錄並連到照顧指南；沒填個人資料時請他去完善", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    expect(out).toContain("尚無閱讀紀錄。");
    expect(out).toContain('href="/modules"');
    expect(out).toContain("尚未填寫個人資料。");
    expect(out).toContain('href="/onboarding"');
    expect(out).toContain("立即完善 →");
  });

  it("有閱讀紀錄：每筆連到課程、寫單元名稱，已讀與未讀完用文字標示（不只靠顏色）", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.findMany.mockResolvedValue([progress(1, "什麼是失智症", "completed"), progress(2, "溝通技巧", "in_progress")]);
    const out = await html();
    expect(out).toContain('href="/lessons/101"');
    expect(out).toContain("什麼是失智症");
    expect(out).toContain("認識失智症");
    expect(out).toContain("✓ 已讀");
    expect(out).toContain("未讀完");
    expect(out).not.toContain("尚無閱讀紀錄");
  });

  it("只列最近 8 筆閱讀紀錄", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.findMany.mockResolvedValue(Array.from({ length: 10 }, (_, i) => progress(i + 1, `單元${i + 1}`, "completed")));
    const out = await html();
    expect(out.match(/href="\/lessons\//g)).toHaveLength(8);
  });

  it("個人資料：有填的欄位才列，選項翻成中文，沒填的不列", async () => {
    mocks.findUnique.mockResolvedValue(
      user({ ageBracket: null, gender: null, educationLevel: null, occupation: null, city: "臺北市", careRelationship: "child", careStage: "mild", experienceYears: 2, role: null, workplace: null }),
    );
    const out = await html();
    for (const [k, v] of [["縣市", "臺北市"], ["照顧關係", "子女"], ["失智程度", "輕度"], ["照顧年資", "1–3 年"]]) {
      expect(out, k).toMatch(new RegExp(`<dt>${k}</dt><dd>${v}</dd>`));
    }
    expect(out).not.toContain("<dt>職稱</dt>");
    expect(out).not.toContain("尚未填寫個人資料");
  });

  // 找出標題為「LINE 失智症小幫手」的那張卡（沒有就回傳 null）
  const lineCard = (out: string) => out.split("<section").find((s) => s.includes(">LINE 失智症小幫手</h2>")) ?? null;
  const LINE_CARD_TEXT = "小幫手由 AI 自動回覆，隨時可以詢問照顧上的問題，內容僅供參考，身體狀況與用藥請洽醫師或護理師。";

  // spectra-scenario: line-helper-access / Signed-in member sees the LINE helper card
  it("一般會員的會員資料頁有「LINE 失智症小幫手」卡，說明寫由 AI 回覆，「加入 LINE 小幫手 →」在新分頁開 LINE 加好友頁", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    const card = lineCard(out);
    expect(card).not.toBeNull();
    expect(card).toMatch(/<h2[^>]*>LINE 失智症小幫手<\/h2>/);
    expect(card).toContain(LINE_CARD_TEXT);
    expect(card).toContain("AI");
    const link = card!.match(/<a [^>]*>加入 LINE 小幫手 →<\/a>/)?.[0];
    expect(link).toBeDefined();
    expect(link).toContain(`href="${LINE_URL}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  });

  it("LINE 卡排在「個人資料」卡之後、最下面的按鈕列之前", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    const at = out.indexOf(">LINE 失智症小幫手</h2>");
    expect(out.indexOf(">個人資料</h2>")).toBeLessThan(at);
    expect(at).toBeLessThan(out.indexOf("繼續閱讀 →"));
  });

  // spectra-scenario: line-helper-access / Study participant also sees the card
  it("已綁定的研究受測者也看得到「LINE 失智症小幫手」卡，內容和一般會員相同", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.participantFind.mockResolvedValue({ studyId: "F01", posttestOpenedAt: null });
    const out = await html();
    expect(out).toContain("我的研究參與");
    const card = lineCard(out);
    expect(card).not.toBeNull();
    expect(card).toContain(LINE_CARD_TEXT);
    expect(card).toContain(`href="${LINE_URL}"`);
    expect(card).toContain("加入 LINE 小幫手 →");
  });

  // spectra-scenario: line-helper-access / No site copy claims human or professional replies
  it("會員資料頁不說小幫手是「即時支援」「專業協助」或「聯繫我們」", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    for (const w of ["即時支援", "專業協助", "聯繫我們"]) expect(out, w).not.toContain(w);
  });

  it("最下面有「繼續閱讀」連結與「登出」按鈕", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    expect(out).toMatch(/<a[^>]*href="\/modules"[^>]*>繼續閱讀 →<\/a>/);
    expect(out).toMatch(/<button[^>]*type="button"[^>]*>登出<\/button>/);
  });

  it("區塊都有標題：最近閱讀紀錄、個人資料各是 h2，區塊用標題命名", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    expect(out).toMatch(/<h2 id="member-read-h">最近閱讀紀錄<\/h2>/);
    expect(out).toMatch(/<h2 id="member-profile-h">個人資料<\/h2>/);
    expect(out).toContain('aria-labelledby="member-read-h"');
    expect(out).toContain('aria-labelledby="member-profile-h"');
  });

  it("不是研究受測者：沒有研究參與區塊", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    const out = await html();
    expect(out).not.toContain("我的研究參與");
    expect(mocks.lessonCount).not.toHaveBeenCalled();
  });

  it("已綁定的受測者：最上方有研究參與區塊，含繼續聽、已讀篇數與照顧資源頁數", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.participantFind.mockResolvedValue({ studyId: "F01", posttestOpenedAt: null });
    mocks.findMany.mockResolvedValue([
      progress(1, "什麼是失智症", "completed", 300),
      progress(2, "溝通技巧", "in_progress", 192),
    ]);
    mocks.pageViewFindMany.mockResolvedValue([{ path: "/resources" }, { path: "/resources/goal/foreign" }]);
    mocks.completedCount.mockResolvedValue(1);
    const out = await html();
    expect(out.indexOf("我的研究參與")).toBeLessThan(out.indexOf("最近閱讀紀錄"));
    expect(out).toContain("研究編號 F01");
    expect(out).toMatch(/href="\/lessons\/102"[^>]*>繼續聽〈溝通技巧〉：從 03:12 繼續/);
    expect(out).toContain("已讀 1 / 29 篇");
    expect(out).toContain("看過 2 個頁面");
    expect(out).not.toContain("後測");
  });

  it("已讀篇數的分母只算已發布的課，和研究後台名單用同一個條件（受測者讀完全部已發布的課就是 100%）", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.participantFind.mockResolvedValue({ studyId: "F01", posttestOpenedAt: null });
    await html();
    expect(mocks.lessonCount).toHaveBeenCalledWith({ where: { module: { published: true } } });
  });

  it("已讀篇數的分子也只算已發布的課：讀過的課後來下架，不會出現「30 / 29 篇」", async () => {
    mocks.findUnique.mockResolvedValue(user(null));
    mocks.participantFind.mockResolvedValue({ studyId: "F01", posttestOpenedAt: null });
    // 閱讀紀錄裡有 3 篇已讀，其中 1 篇的單元已下架；資料庫只數到 2 篇屬於已發布單元
    mocks.findMany.mockResolvedValue([
      progress(1, "什麼是失智症", "completed", 300),
      progress(2, "溝通技巧", "completed", 300),
      progress(3, "已下架的一篇", "completed", 300),
    ]);
    mocks.completedCount.mockResolvedValue(2);
    const out = await html();
    expect(mocks.completedCount).toHaveBeenCalledWith({
      where: { userId: 7, status: "completed", lesson: { module: { published: true } } },
    });
    expect(out).toContain("已讀 2 / 29 篇");
  });
});
