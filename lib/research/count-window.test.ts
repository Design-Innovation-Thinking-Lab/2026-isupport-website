import { describe, expect, it } from "vitest";
import { countWindow, windowWhere } from "./count-window";

const bound = new Date("2026-12-01T02:00:00Z");
const left = new Date("2026-12-08T01:00:00Z");

describe("研究資料的計算區間（名單摘要與研究匯出共用）", () => {
  it("還沒綁定帳號的人沒有區間", () => {
    expect(countWindow({ userId: null, boundAt: null, status: "enrolled", withdrawnAt: null })).toBeNull();
  });

  it("收案中：從綁定時間起算，沒有終點", () => {
    const w = countWindow({ userId: 7, boundAt: bound, status: "enrolled", withdrawnAt: null })!;
    expect(windowWhere(w)).toEqual({ userId: 7, createdAt: { gte: bound } });
    expect(windowWhere(w, "completedAt")).toEqual({ userId: 7, completedAt: { gte: bound } });
  });

  it("已退出：算到退出時間為止（不含），保留退出前的紀錄", () => {
    const w = countWindow({ userId: 7, boundAt: bound, status: "withdrawn", withdrawnAt: left })!;
    expect(windowWhere(w)).toEqual({ userId: 7, createdAt: { gte: bound, lt: left } });
  });

  it("不是已退出的狀態，就算留有退出時間也不截斷（改回收案中時伺服器會清掉，這裡再保險一次）", () => {
    const w = countWindow({ userId: 7, boundAt: bound, status: "completed", withdrawnAt: left })!;
    expect(windowWhere(w)).toEqual({ userId: 7, createdAt: { gte: bound } });
  });

  it("沒有綁定時間的舊資料全算", () => {
    const w = countWindow({ userId: 7, boundAt: null, status: "enrolled", withdrawnAt: null })!;
    expect(windowWhere(w)).toEqual({ userId: 7 });
  });
});
