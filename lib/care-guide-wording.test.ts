import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function sourceFiles(dirs: string[]): string[] {
  return dirs
    .flatMap((d) => walk(join(ROOT, d)))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f))
    .map((f) => relative(ROOT, f).split(sep).join("/"));
}

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

function findMatches(src: string, needles: string[]): string[] {
  const text = stripComments(src);
  return needles.filter((n) => text.includes(n));
}

function scan(files: string[], needles: string[]) {
  const hits: string[] = [];
  for (const file of files) {
    const found = findMatches(readFileSync(join(ROOT, file), "utf-8"), needles);
    for (const n of found) hits.push(`${file}: ${n}`);
  }
  return hits;
}

describe("care guide wording checker", () => {
  it("hits a sample string that contains 「課」", () => {
    expect(findMatches('const label = "學習課程";', ["課"])).toEqual(["課"]);
    expect(findMatches("<p>完成本課</p>", ["課"])).toEqual(["課"]);
  });

  it("ignores 「課」 in comments", () => {
    expect(findMatches("// 全站第一課\nconst a = 1;", ["課"])).toEqual([]);
    expect(findMatches("/* 課程列表 */\nconst a = 1;", ["課"])).toEqual([]);
    expect(findMatches("{/* 課程列表 */}", ["課"])).toEqual([]);
  });

  it("does not treat // inside a URL string as a comment", () => {
    expect(findMatches('const u = "https://example.com"; const t = "課";', ["課"])).toEqual(["課"]);
  });
});

describe("care guide wording", () => {
  it("front-end source has no 「課」 outside admin pages", () => {
    const files = sourceFiles(["app", "components"]).filter(
      (f) => !f.split("/").includes("admin")
    );
    expect(files.length).toBeGreaterThan(20);
    expect(scan(files, ["課"])).toEqual([]);
  });

  it("source has no payment-implying wording", () => {
    const files = sourceFiles(["app", "components", "lib"]);
    expect(scan(files, ["免費試聽", "免費試閱", "解鎖", "🔒"])).toEqual([]);
  });

  it("help page no longer says verification is unnecessary or lists the quiz-is-mandatory question", () => {
    const help = readFileSync(join(ROOT, "app/(main)/help/page.tsx"), "utf-8");
    expect(help).not.toContain("無需驗證信箱");
    expect(help).not.toContain("互動小考是強制的嗎");
    expect(help).toContain("完成驗證後即可登入");
  });
});
