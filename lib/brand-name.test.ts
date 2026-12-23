import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// 使用者看得到的畫面與收到的信件，站名一律是「TW iSupport」、分區名稱一律是「照顧資源」。
// 這裡掃原始碼裡的字串（註解不算）：舊站名「iSupport @ Taiwan」、舊分區名稱「照護資源」不能再出現。
// 不掃：lib/care（官方內容字串，另有逐字比對測試）、測試檔、content/（研究同意書等研究者決定的文件）。
const ROOT = path.resolve(__dirname, "..");
const DIRS = ["app", "components", "lib"];
const OLD = ["iSupport @ Taiwan", "照護資源"];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p === path.join(ROOT, "lib", "care")) continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

const isComment = (line: string) => /^\s*(\/\/|\/\*|\*|\{\/\*)/.test(line);

function hits(word: string): string[] {
  const found: string[] = [];
  for (const d of DIRS) {
    for (const f of walk(path.join(ROOT, d))) {
      fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
        if (line.includes(word) && !isComment(line)) found.push(`${path.relative(ROOT, f)}:${i + 1}`);
      });
    }
  }
  return found;
}

describe("改名 TW iSupport、分區名稱照顧資源", () => {
  it("畫面與信件的字串裡，沒有舊站名「iSupport @ Taiwan」和舊分區名稱「照護資源」", () => {
    for (const w of OLD) expect(hits(w), `仍有「${w}」`).toEqual([]);
  });

  it("檢查器本身抓得到（拿已知存在的新名稱試一次：導覽列標誌文字裡有 TW iSupport）", () => {
    expect(hits("TW iSupport").length).toBeGreaterThan(3);
  });
});
