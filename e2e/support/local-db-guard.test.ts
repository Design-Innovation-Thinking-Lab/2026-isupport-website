import { describe, expect, it } from "vitest";
import { assertLocalDatabaseUrl } from "./local-db-guard";

describe("e2e 只能連本機資料庫", () => {
  it.each([
    "postgresql://u:p@127.0.0.1:5433/isupport_e2e",
    "postgresql://u:p@localhost:5433/isupport_e2e",
    "postgres://u:p@LOCALHOST:5433/isupport_e2e?schema=public",
  ])("放行本機網址 %s", (url) => {
    expect(() => assertLocalDatabaseUrl(url)).not.toThrow();
  });

  it.each([
    ["Supabase 風格的假網址", "postgresql://u:secret-pw@example.supabase.com:5432/x"],
    ["Supabase pooler 風格的假網址", "postgresql://postgres.abc:secret-pw@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres"],
    ["看起來像本機的網域", "postgresql://u:secret-pw@localhost.evil.example:5433/x"],
    ["帳號欄寫 localhost、實際主機在後面", "postgresql://localhost:secret-pw@example.com:5432/x"],
    ["查詢參數另外指定主機", "postgresql://u:secret-pw@127.0.0.1:5433/x?host=example.com"],
    ["沒有設定", undefined],
    ["空字串", "   "],
    ["無法解析", "not a url secret-pw"],
    ["不是 PostgreSQL", "mysql://u:secret-pw@127.0.0.1:3306/x"],
  ])("擋下：%s", (_label, url) => {
    expect(() => assertLocalDatabaseUrl(url)).toThrow("e2e 只能連本機資料庫");
  });

  it("錯誤訊息不含連線字串、帳密或主機名", () => {
    const url = "postgresql://someuser:secret-pw@example.supabase.com:5432/x";
    let message = "";
    try {
      assertLocalDatabaseUrl(url);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toBe("");
    expect(message).not.toContain("secret-pw");
    expect(message).not.toContain("someuser");
    expect(message).not.toContain("supabase");
    expect(message).not.toContain("postgresql://");
  });
});
