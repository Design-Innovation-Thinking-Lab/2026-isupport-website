import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn(async (): Promise<unknown[]> => []));

vi.mock("@/lib/db", () => ({
  db: {
    user: { findMany },
  },
}));

const { default: AdminUsersPage } = await import("./page");

describe("AdminUsersPage LINE name column", () => {
  const row = (id: number, lineDisplayName: string | null) => ({
    id,
    emailAddress: null,
    phoneNumber: null,
    lineDisplayName,
    isAdmin: false,
    userType: null,
    caregiverType: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    profile: null,
    _count: { progress: 0 },
  });

  it("shows each user's LINE name in its own column, and a dash when there is none", async () => {
    findMany.mockResolvedValueOnce([row(1, "小美"), row(2, null)]);

    const html = renderToStaticMarkup(await AdminUsersPage({ searchParams: Promise.resolve({}) }));

    expect(html).toContain("<th");
    expect(html).toContain("LINE 名稱");
    expect(html).toContain("<td>小美</td>");
    expect(html).toMatch(/<td class="adm-num">2<\/td>[\s\S]*?<td>—<\/td><td>—<\/td>/);
  });
});

describe("AdminUsersPage export links", () => {
  it("renders distinguishable downloads for person-level and progress-detail CSV files", async () => {
    const page = await AdminUsersPage({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(page);

    expect(html).toContain('href="/api/admin/export/users"');
    expect(html).toContain("匯出使用者清單 CSV");
    expect(html).toContain('href="/api/admin/export/learning-progress"');
    expect(html).toContain("匯出學習進度明細 CSV");
  });
});
