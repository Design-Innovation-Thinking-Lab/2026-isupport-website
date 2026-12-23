import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const now = Date.now();
const day = 24 * 60 * 60 * 1000;
/** 距今 n 天的日期字串（YYYY-MM-DD），給使用開始日用 */
const key = (offsetDays: number) => new Date(now + offsetDays * day).toISOString().slice(0, 10);
const monthDay = (k: string) => `${Number(k.slice(5, 7))}/${Number(k.slice(8, 10))}`;
const WAIT_START = key(20);

const rows = [
  {
    id: 1, studyId: "F01", fullName: "王小明", contactPhone: "0912345678", bound: true,
    boundAt: new Date(now - 20 * day), status: "enrolled", completedLessons: 5, resourcePagesViewed: 3,
    lastActivityAt: new Date(now - 10 * day), activeDaysLast7: 0 as number | null, lastContactAt: new Date(now - 3 * day),
    studyGroup: "intervention" as string | null, usageStartOn: null as string | null, usageStartKey: key(-20) as string | null,
    usageWaiting: false, usageJudged: true, earlyUseDays: 0,
    nextContactAt: new Date(now - day), posttestOpenedAt: null, posttestDoneAt: null,
    // 助理備註裡剛好寫了同樣的字：不算系統標記，不顯示「編號重複」
    note: "已問過【編號重複】的事，是誤會" as string | null, systemNote: null as string | null,
    formSubmittedAt: null, importedAt: new Date(now - 21 * day),
  },
  {
    id: 2, studyId: "F02", fullName: "李小華", contactPhone: "0987654321", bound: false,
    boundAt: null, status: "enrolled", completedLessons: 0, resourcePagesViewed: 0,
    lastActivityAt: null, activeDaysLast7: null, lastContactAt: null, nextContactAt: null, posttestOpenedAt: null,
    studyGroup: null, usageStartOn: null, usageStartKey: null, usageWaiting: false, usageJudged: false, earlyUseDays: 0,
    posttestDoneAt: new Date(now - day), note: null,
    systemNote: "【編號重複】2026-12-05 10:03（台北時間）新送來：王大明，電話末 3 碼 321。未匯入，請聯絡研究者。", formSubmittedAt: null, importedAt: new Date(now - day),
  },
  {
    id: 3, studyId: "F03", fullName: "陳大文", contactPhone: null, bound: true,
    boundAt: new Date(now - 5 * day), status: "completed", completedLessons: 8, resourcePagesViewed: 1,
    lastActivityAt: new Date(now - 2 * day), activeDaysLast7: 1, lastContactAt: null,
    studyGroup: "intervention", usageStartOn: null, usageStartKey: key(-5), usageWaiting: false, usageJudged: false, earlyUseDays: 0,
    nextContactAt: null, posttestOpenedAt: null, posttestDoneAt: null, note: null,
    formSubmittedAt: null, importedAt: new Date(now - 6 * day),
  },
  {
    // 等待組：收案當天綁定，開始日還在 20 天後；綁定後有 2 天提前使用
    id: 4, studyId: "F04", fullName: "林等待", contactPhone: "0911000444", bound: true,
    boundAt: new Date(now - 10 * day), status: "enrolled", completedLessons: 0, resourcePagesViewed: 0,
    lastActivityAt: new Date(now - 12 * day), activeDaysLast7: null, lastContactAt: null,
    studyGroup: "waitlist", usageStartOn: WAIT_START, usageStartKey: WAIT_START, usageWaiting: true, usageJudged: false, earlyUseDays: 2,
    nextContactAt: null, posttestOpenedAt: null, posttestDoneAt: null, note: null,
    formSubmittedAt: null, importedAt: new Date(now - 11 * day),
  },
  {
    // 介入組，綁定第 4 天：天數 0 但還不到 7 天，不標紅
    id: 5, studyId: "F05", fullName: "周新綁", contactPhone: "0911000555", bound: true,
    boundAt: new Date(now - 3 * day), status: "enrolled", completedLessons: 0, resourcePagesViewed: 0,
    lastActivityAt: new Date(now - day), activeDaysLast7: 0, lastContactAt: null,
    studyGroup: "intervention", usageStartOn: null, usageStartKey: key(-3), usageWaiting: false, usageJudged: false, earlyUseDays: 0,
    nextContactAt: null, posttestOpenedAt: null, posttestDoneAt: null, note: null,
    formSubmittedAt: null, importedAt: new Date(now - 4 * day),
  },
];

const lessonCount = vi.hoisted(() => vi.fn(async () => 8 as number));

vi.mock("@/lib/research/participants", async (orig) => {
  const real = await orig<typeof import("@/lib/research/participants")>();
  return { ...real, getParticipantRows: async () => rows };
});
/** 登入者：預設是管理員；測試可改成研究助理或未登入。權限一律以 user.findUnique 的結果為準。 */
const viewer = vi.hoisted(() => ({
  session: { user: { id: "1" } } as { user: { id: string } } | null,
  user: { id: 1, isAdmin: true, isResearchStaff: false } as { id: number; isAdmin: boolean; isResearchStaff: boolean } | null,
}));
vi.mock("@/lib/auth", () => ({ auth: async () => viewer.session }));
vi.mock("@/lib/db", () => ({
  db: { lesson: { count: lessonCount }, user: { findUnique: async () => viewer.user } },
}));

const { default: ResearchHomePage } = await import("./page");

const render = async (filter?: string, group?: string) => {
  const params: Record<string, string> = {};
  if (filter) params.filter = filter;
  if (group) params.group = group;
  return renderToStaticMarkup(await ResearchHomePage({ searchParams: Promise.resolve(params) }));
};

/** 名單 tbody 裡出現的研究編號，照畫面順序。 */
const listed = (out: string) => [...out.slice(out.indexOf("<tbody")).matchAll(/href="\/research\/participants\/\d+"[^>]*>(F\d+)</g)].map((m) => m[1]);

const rowHtml = (out: string, code: string) =>
  out.slice(out.indexOf("<tbody")).split("<tr>").find((r) => r.includes(`>${code}<`))!;
/** 欄位順序：研究編號、姓名、聯絡電話、是否已綁定、已讀篇數、資源瀏覽數、組別、最後上線、使用天數 */
const cell = (out: string, code: string, index: number) =>
  [...rowHtml(out, code).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)][index];
const COL_GROUP = 6;
const COL_LAST = 7;
const COL_DAYS = 8;
const chipOf = (out: string, label: string) =>
  new RegExp(`${label}<span class="adm-filter-count">(\\d+)</span>`).exec(out)?.[1];

describe("/research 受測者追蹤", () => {
  it("頁首有標題與三個人數：受測者總數、已綁定帳號、後測已完成", async () => {
    const out = await render();
    expect(out).toContain("受測者追蹤");
    expect(out).toMatch(/受測者總數<\/span><strong>5</);
    expect(out).toMatch(/已綁定帳號<\/span><strong>4</);
    expect(out).toMatch(/後測已完成<\/span><strong>1</);
  });

  it("篩選膠囊在名單上方，帶人數，三組各算對：打電話 1、未綁定 1、7 天沒上線 1（等待組不算）", async () => {
    const out = await render();
    expect(out.indexOf("今天要打電話")).toBeLessThan(out.indexOf("<table"));
    expect(chipOf(out, "全部")).toBe("5");
    expect(chipOf(out, "今天要打電話")).toBe("1");
    expect(chipOf(out, "還沒綁定帳號")).toBe("1");
    expect(chipOf(out, "超過 7 天沒上線")).toBe("1");
    // 目前選中的是「全部」
    expect(out).toMatch(/aria-current="true"[^>]*>全部</);
  });

  it("不篩選時列出全部五位；?filter=call 只剩要打電話的 F01", async () => {
    expect(listed(await render())).toEqual(["F01", "F02", "F03", "F04", "F05"]);
    const call = await render("call");
    expect(listed(call)).toEqual(["F01"]);
    expect(call).toMatch(/aria-current="true"[^>]*>今天要打電話</);
  });

  it("?filter=unbound 只剩還沒綁定的 F02；?filter=inactive 只剩 7 天沒上線的 F01，等待中的 F04 不在內", async () => {
    expect(listed(await render("unbound"))).toEqual(["F02"]);
    expect(listed(await render("inactive"))).toEqual(["F01"]);
  });

  it("網址參數亂寫時當作「全部」，不會出錯", async () => {
    expect(listed(await render("nonsense", "nonsense"))).toEqual(["F01", "F02", "F03", "F04", "F05"]);
  });

  it("下載資料只給管理員：研究助理、未登入、查不到使用者都看不到整區，名單照常顯示", async () => {
    const admin = await render();
    expect(admin).toContain("下載資料");
    try {
      viewer.user = { id: 1, isAdmin: false, isResearchStaff: true };
      const staff = await render();
      expect(staff).not.toContain("下載資料");
      expect(staff).not.toContain("/api/research/export/");
      expect(listed(staff)).toEqual(["F01", "F02", "F03", "F04", "F05"]);

      viewer.session = null;
      expect(await render()).not.toContain("/api/research/export/");

      viewer.session = { user: { id: "1" } };
      viewer.user = null;
      expect(await render()).not.toContain("/api/research/export/");
    } finally {
      viewer.session = { user: { id: "1" } };
      viewer.user = { id: 1, isAdmin: true, isResearchStaff: false };
    }
  });

  it("名單有規格列出的欄位，並有六種下載（管理員看得到）", async () => {
    const out = await render();
    for (const h of ["研究編號", "姓名", "聯絡電話", "綁定", "已讀篇數", "資源瀏覽", "組別", "最後上線", "近 7 天使用天數", "上次電話", "下次聯絡日", "狀態"]) {
      expect(out, h).toContain(`>${h}</th>`);
    }
    for (const old of ["是否已綁定", "照顧資源瀏覽數", "最後上線時間", "最近電話時間"]) {
      expect(out, old).not.toContain(`>${old}</th>`);
    }
    expect(out.match(/href="\/api\/research\/export\//g)).toHaveLength(6);
    const links = [...out.matchAll(/href="\/api\/research\/export\/([\w-]+)"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]]);
    expect(links).toEqual([
      ["participants", "受測者名單"],
      ["contacts", "電話紀錄"],
      ["learning-events", "收聽紀錄"],
      ["quiz-responses", "測驗作答"],
      ["page-views", "頁面瀏覽"],
      ["logins", "登入紀錄"],
    ]);
    expect(out).toContain('href="/research/participants/1"');
  });

  it("已讀篇數畫進度條，分母是已發布課堂總數；查不到總數時只顯示數字", async () => {
    const out = await render();
    expect(out).toContain("5/8");
    expect(out).toContain("8/8");
    lessonCount.mockResolvedValueOnce(0);
    const noTotal = await render();
    expect(noTotal).not.toContain("5/8");
    expect(noTotal).not.toContain("adm-bar");
    lessonCount.mockRejectedValueOnce(new Error("db down"));
    expect(await render()).not.toContain("adm-bar");
  });

  it("最後上線超過 7 天用紅字寫「N 天前」，7 天內不標紅；等待中的人即使很久沒上線也不標紅", async () => {
    const out = await render();
    expect(out).toMatch(/class="adm-overdue">10 天前/);
    expect(out).toContain(">2 天前<");
    expect(out).not.toMatch(/class="adm-overdue">2 天前/);
    expect(cell(out, "F04", COL_LAST)[0]).not.toContain("adm-overdue");
    expect(cell(out, "F04", COL_LAST)[1]).toContain("12 天前");
  });

  it("名單多一欄「近 7 天使用天數」：已綁定顯示「N 天」，未綁定顯示「—」", async () => {
    const out = await render();
    expect(cell(out, "F01", COL_DAYS)[1]).toBe("0 天");
    expect(cell(out, "F03", COL_DAYS)[1]).toContain("1 天");
    expect(cell(out, "F02", COL_DAYS)[1]).toBe("—");
  });

  it("收案中、使用滿 7 天且近 7 天用不到 2 天標紅；已完成、未滿 7 天、等待中、未綁定都不標紅", async () => {
    const out = await render();
    expect(cell(out, "F01", COL_DAYS)[0]).toContain("adm-overdue");
    for (const code of ["F02", "F03", "F04", "F05"]) {
      expect(cell(out, code, COL_DAYS)[0], code).not.toContain("adm-overdue");
    }
    // 未滿 7 天的只顯示天數，不加註解、不標紅
    expect(cell(out, "F05", COL_DAYS)[1]).toBe("0 天");
    expect(out).not.toContain("暫不判斷");
  });

  it("等待組在開始日之前顯示「等待中，M/D 開始」，並標出等待期提前使用天數", async () => {
    const out = await render();
    const days = cell(out, "F04", COL_DAYS)[1];
    expect(days).toContain(`等待中，${monthDay(WAIT_START)} 開始`);
    expect(days).toContain("等待期提前使用 2 天");
    expect(days).not.toContain("暫不判斷");
    // 沒有提前使用的人不顯示這個標記
    expect(out.match(/等待期提前使用/g)).toHaveLength(1);
  });

  it("名單有「組別」欄：介入組、等待組、未設定；未設定用醒目樣式提醒助理去設", async () => {
    const out = await render();
    expect(cell(out, "F01", COL_GROUP)[1]).toContain("介入組");
    expect(cell(out, "F04", COL_GROUP)[1]).toContain("等待組");
    const unset = cell(out, "F02", COL_GROUP)[1];
    expect(unset).toContain("未設定");
    expect(unset).toContain("adm-pill--warn");
    expect(cell(out, "F01", COL_GROUP)[1]).not.toContain("adm-pill--warn");
  });

  it("篩選「近 7 天用不到 2 天」只列已綁定、收案中、使用滿 7 天、少於 2 天的 F01，舊的「超過 7 天沒上線」仍在", async () => {
    const out = await render();
    expect(chipOf(out, "近 7 天用不到 2 天")).toBe("1");
    expect(chipOf(out, "超過 7 天沒上線")).toBe("1");
    expect(out.indexOf("超過 7 天沒上線")).toBeLessThan(out.indexOf("近 7 天用不到 2 天"));
    const low = await render("lowuse");
    expect(listed(low)).toEqual(["F01"]);
    expect(low).toMatch(/aria-current="true"[^>]*>近 7 天用不到 2 天</);
  });

  it("組別篩選在第二排，全部／介入組／等待組各帶人數，選中的標示目前選項", async () => {
    const out = await render();
    const groupBar = out.slice(out.indexOf('aria-label="篩選組別"'));
    expect(groupBar.indexOf("全部")).toBeLessThan(groupBar.indexOf("介入組"));
    expect(groupBar.indexOf("介入組")).toBeLessThan(groupBar.indexOf("等待組"));
    expect(chipOf(out, "介入組")).toBe("3");
    expect(chipOf(out, "等待組")).toBe("1");
    const waitlist = await render(undefined, "waitlist");
    expect(listed(waitlist)).toEqual(["F04"]);
    expect(waitlist).toMatch(/aria-current="true"[^>]*>等待組</);
    expect(listed(await render(undefined, "intervention"))).toEqual(["F01", "F03", "F05"]);
    expect(listed(await render(undefined, "all"))).toHaveLength(5);
  });

  it("組別篩選和狀態篩選一起用：選了組別，狀態膠囊的人數與名單都只算那一組，連結也保留另一個條件", async () => {
    const out = await render("lowuse", "intervention");
    expect(listed(out)).toEqual(["F01"]);
    expect(chipOf(out, "全部")).toBe("3");
    expect(chipOf(out, "超過 7 天沒上線")).toBe("1");
    expect(chipOf(out, "近 7 天用不到 2 天")).toBe("1");
    // 組別膠囊的人數不受狀態篩選影響
    expect(chipOf(out, "等待組")).toBe("1");
    expect(out).toContain('href="/research?filter=lowuse&amp;group=waitlist"');
    expect(out).toContain('href="/research?filter=inactive&amp;group=intervention"');
    expect(out).toContain('href="/research?group=intervention"');

    // 等待組裡沒有任何人用不足
    const none = await render("lowuse", "waitlist");
    expect(listed(none)).toEqual([]);
    expect(none).toContain("目前沒有需要處理的人。");
  });

  it("已讀篇數的分母只算已發布的課（和會員頁同一個條件）", async () => {
    lessonCount.mockClear();
    await render();
    expect(lessonCount).toHaveBeenCalledWith({ where: { module: { published: true } } });
  });

  it("系統標記含【編號重複】的列顯示「編號重複」標籤；只有助理備註寫到這幾個字的列沒有", async () => {
    const out = await render();
    expect(out.match(/編號重複<\/span>/g)).toHaveLength(1);
    expect(rowHtml(out, "F02")).toContain("編號重複");
    expect(rowHtml(out, "F01")).not.toContain("編號重複");
  });

  it("頁首只寫「共 N 位」；選了篩選才多一行「目前列出 N 位」，沒有長篇說明；下載區沒有說明段", async () => {
    const all = await render();
    expect(all).toContain("共 5 位<");
    expect(all).not.toContain("點研究編號進入詳細頁");
    expect(all).not.toContain("目前列出");
    expect(all).not.toContain("直接開啟");
    const call = await render("call");
    expect(call).toContain("目前列出 1 位<");
    expect(call).not.toContain("最近一次電話紀錄約定");
    const low = await render("lowuse");
    expect(low).toContain("目前列出 1 位<");
    expect(low).not.toContain("研究規則是每週至少使用兩天");
  });

  it("沒有人時顯示原本的說明文字；篩選後沒人顯示「目前沒有需要處理的人」", async () => {
    expect(await render("unbound")).not.toContain("目前沒有需要處理的人");
    rows.splice(0, rows.length - 1); // 只剩 F05：已綁定、不用打電話、近期有上線
    expect(await render("call")).toContain("目前沒有需要處理的人。");
    rows.splice(0, rows.length);
    expect(await render()).toContain("還沒有匯入任何受測者。前測表單送出後，名單會自動出現在這裡。");
  });
});
