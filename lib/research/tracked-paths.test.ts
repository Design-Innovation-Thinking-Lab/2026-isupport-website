import { describe, expect, it } from "vitest";
import { isTrackedPath, normalizeTrackedPath } from "./tracked-paths";

describe("哪些頁面的瀏覽要記錄", () => {
  // 規格 participant-activity-log 的路徑表
  it.each([
    ["/resources", true],
    ["/resources/item/home-care", true],
    ["/lessons/12", true],
    ["/modules", true],
    ["/resourcesx", false],
    ["/member", false],
    ["/research", false],
  ])("路徑 %s 是否記錄：%s", (path, expected) => {
    expect(isTrackedPath(path)).toBe(expected);
  });

  it("其他不該記錄的路徑也不記：首頁、後台、/join、/modulesfoo", () => {
    for (const path of ["/", "/admin/users", "/join", "/modulesfoo", "/lessonsx/1", "/api/lessons/1"]) {
      expect(isTrackedPath(path), path).toBe(false);
    }
  });

  it("去掉查詢字串與錨點後才記", () => {
    expect(normalizeTrackedPath("/resources/goal/foreign?region=taipei")).toBe("/resources/goal/foreign");
    expect(normalizeTrackedPath("/lessons/3#quiz")).toBe("/lessons/3");
  });

  it("結尾斜線視為同一頁", () => {
    expect(normalizeTrackedPath("/resources/")).toBe("/resources");
    expect(normalizeTrackedPath("/modules/2/")).toBe("/modules/2");
  });

  it("不是字串、空字串、不以 / 開頭的完整網址一律不記", () => {
    for (const bad of [undefined, null, 42, {}, "", "resources", "https://example.com/resources", "//resources"]) {
      expect(normalizeTrackedPath(bad), String(bad)).toBeNull();
    }
  });

  it("含空白、控制字元或 .. 段落的路徑不記", () => {
    expect(normalizeTrackedPath("/resources/a b")).toBeNull();
    expect(normalizeTrackedPath("/resources/a\nb")).toBeNull();
    expect(normalizeTrackedPath("/resources/../member")).toBeNull();
  });

  it("過長的路徑不記", () => {
    expect(normalizeTrackedPath(`/resources/${"a".repeat(300)}`)).toBeNull();
  });
});
