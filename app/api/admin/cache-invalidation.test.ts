import { beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * 後台改了主題、課程、外部資源之後，前台用 unstable_cache 存的頁面資料要馬上失效，
 * 不然要等 3600 秒才看得到。寫法依 Next.js 16 文件 revalidateTag：
 * node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidateTag.md
 * 第二個參數 { expire: 0 } 代表不再給舊內容，下一位訪客直接拿新資料。
 */

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }));

const auth = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => auth() }));

const write = () => vi.fn(async () => ({ id: 5 }));
const mockDb = {
  user: { findUnique: vi.fn(async () => ({ id: 1, isAdmin: true })) },
  learningModule: { create: write(), update: write(), delete: write() },
  lesson: { create: write(), update: write(), delete: write() },
  externalResource: { create: write(), update: write(), delete: write() },
};
vi.mock("@/lib/db", () => ({ db: mockDb }));

const modulesRoute = await import("./modules/route");
const moduleRoute = await import("./modules/[id]/route");
const lessonsRoute = await import("./lessons/route");
const lessonRoute = await import("./lessons/[id]/route");
const resourcesRoute = await import("./resources/route");
const resourceRoute = await import("./resources/[id]/route");

const ctx = { params: Promise.resolve({ id: "5" }) };
const req = (method: string) =>
  new Request("http://localhost/api/admin/x", {
    method,
    body: method === "DELETE" ? undefined : JSON.stringify({ title: "t", learningModuleId: 1 }),
  });

type Case = {
  name: string;
  tag: string;
  run: () => Promise<Response>;
  table: "learningModule" | "lesson" | "externalResource";
  op: "create" | "update" | "delete";
};

const cases: Case[] = [
  { name: "新增主題", tag: "learning-modules", table: "learningModule", op: "create", run: () => modulesRoute.POST(req("POST")) },
  { name: "修改主題", tag: "learning-modules", table: "learningModule", op: "update", run: () => moduleRoute.PATCH(req("PATCH"), ctx) },
  { name: "刪除主題", tag: "learning-modules", table: "learningModule", op: "delete", run: () => moduleRoute.DELETE(req("DELETE"), ctx) },
  { name: "新增課程", tag: "learning-modules", table: "lesson", op: "create", run: () => lessonsRoute.POST(req("POST")) },
  { name: "修改課程", tag: "learning-modules", table: "lesson", op: "update", run: () => lessonRoute.PATCH(req("PATCH"), ctx) },
  { name: "刪除課程", tag: "learning-modules", table: "lesson", op: "delete", run: () => lessonRoute.DELETE(req("DELETE"), ctx) },
  { name: "新增外部資源", tag: "external-resources", table: "externalResource", op: "create", run: () => resourcesRoute.POST(req("POST")) },
  { name: "修改外部資源", tag: "external-resources", table: "externalResource", op: "update", run: () => resourceRoute.PATCH(req("PATCH"), ctx) },
  { name: "刪除外部資源", tag: "external-resources", table: "externalResource", op: "delete", run: () => resourceRoute.DELETE(req("DELETE"), ctx) },
];

describe("後台改資料後前台快取立刻失效", () => {
  beforeEach(() => {
    revalidateTag.mockReset();
    auth.mockReset();
    auth.mockResolvedValue({ user: { id: "1" } });
    mockDb.user.findUnique.mockResolvedValue({ id: 1, isAdmin: true });
    for (const t of ["learningModule", "lesson", "externalResource"] as const) {
      for (const op of ["create", "update", "delete"] as const) {
        mockDb[t][op].mockReset();
        mockDb[t][op].mockResolvedValue({ id: 5 });
      }
    }
  });

  it.each(cases)("$name 成功後清掉 $tag", async ({ tag, run }) => {
    const res = await run();
    expect(res.status).toBeLessThan(300);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
  });

  it.each(cases)("$name 資料庫寫入失敗時不清快取", async ({ table, op, run }) => {
    mockDb[table][op].mockRejectedValue(new Error("db down"));
    await expect(run()).rejects.toThrow("db down");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each(cases)("$name 沒有管理員權限時不清快取", async ({ run }) => {
    mockDb.user.findUnique.mockResolvedValue({ id: 1, isAdmin: false });
    const res = await run();
    expect(res.status).toBe(403);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("每個 unstable_cache 的 tag 都有後台路由負責清掉", () => {
  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      if (name === "node_modules" || name === ".next" || name === "generated") return [];
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) return walk(full);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
    });
  }

  /** 從原始碼抓出 unstable_cache 選項裡的 tags: ["a", "b"] */
  function cacheTagsIn(source: string): string[] {
    return [...source.matchAll(/tags:\s*\[([^\]]*)\]/g)].flatMap((m) =>
      [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]),
    );
  }

  /** 後台路由原始碼裡 revalidateTag("x", ...) 的 tag */
  function revalidatedTagsIn(source: string): string[] {
    return [...source.matchAll(/revalidateTag\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
  }

  it("檢查器本身抓得到沒人負責的 tag（先對樣本試一次）", () => {
    expect(cacheTagsIn(`unstable_cache(fn, ["k"], { revalidate: 3600, tags: ["orphan-tag", "b"] })`)).toEqual([
      "orphan-tag",
      "b",
    ]);
    expect(revalidatedTagsIn(`revalidateTag("b", { expire: 0 });`)).toEqual(["b"]);
  });

  it("所有快取 tag 都被後台路由清掉", () => {
    const root = process.cwd();
    const cacheTags = new Set(
      ["app", "lib", "components"]
        .flatMap((d) => walk(path.join(root, d)))
        .filter((f) => !f.includes(`${path.sep}api${path.sep}admin${path.sep}`))
        .flatMap((f) => cacheTagsIn(readFileSync(f, "utf-8"))),
    );
    expect([...cacheTags].sort()).toEqual(["external-resources", "learning-modules"]);

    const revalidated = new Set(
      walk(path.join(root, "app", "api", "admin")).flatMap((f) => revalidatedTagsIn(readFileSync(f, "utf-8"))),
    );
    const missing = [...cacheTags].filter((t) => !revalidated.has(t));
    expect(missing).toEqual([]);
  });
});
