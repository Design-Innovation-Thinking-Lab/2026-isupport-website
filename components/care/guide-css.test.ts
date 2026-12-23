import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// 說明卡 B 版用到的 class 只能在 globals.css 的 B 版那一段定義。
// 2026-11-15 曾用了既有的 .care-more（入口卡片的小字，預設 display: none），「其他選擇」整塊在瀏覽器裡看不到；
// jsdom 不載 CSS，元件測試抓不到這種撞名，所以直接檢查樣式表。
const css = fs.readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8").replace(/\r\n/g, "\n");
const MARK = "/* 說明卡 B 版";

describe("說明卡 B 版的樣式", () => {
  it("B 版的 class 不在樣式表的其他地方被定義", () => {
    const at = css.indexOf(MARK);
    expect(at).toBeGreaterThan(0);
    const before = css.slice(0, at);
    for (const cls of ["care-others", "care-fold", "care-rec", "care-rec-tag", "care-list-cite"]) {
      expect(before.match(new RegExp(`\\.${cls}(?![\\w-])`)), cls).toBeNull();
    }
  });

  it("全部照顧資源清單與單項資源頁的 class 也不在前面被定義過", () => {
    const at = css.indexOf("/* 全部照顧資源的服務清單與單項資源頁");
    expect(at).toBeGreaterThan(0);
    const before = css.slice(0, at);
    for (const cls of ["care-filter", "care-filter-label", "care-dir", "care-empty", "care-item-notes", "care-item-detail"]) {
      expect(before.match(new RegExp(`\\.${cls}(?![\\w-])`)), cls).toBeNull();
    }
  });

  it("檢查器本身抓得到撞名（先用已知存在的 .care-more 試一次）", () => {
    expect(css.slice(0, css.indexOf(MARK)).match(/\.care-more(?![\w-])/)).not.toBeNull();
  });
});
