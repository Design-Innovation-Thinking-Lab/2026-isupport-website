import { beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/**
 * 研究助理 API 守門檢查，兩道防線：
 * 1. 行為測試（主要）：每個 route.ts 的每個 HTTP 方法，未登入與非研究助理呼叫時，
 *    都要回 401／403，而且除了「查使用者」那一次，資料庫與快取清除一個都不能碰。
 *    路由用 import.meta.glob 掃描，新增後台路由會自動被測到。
 * 2. 靜態檢查（輔助）：方法本體的第一個語句必須是
 *    `const X = await requireResearchStaff(...)`，緊接 `if (!X.ok) return X.response;`。
 */

const state = vi.hoisted(() => ({
  calls: [] as string[],
  authResult: null as unknown,
  userResult: null as unknown,
}));

/** 任何被呼叫的函式都記下完整路徑（例如 learningModule.delete），回傳 undefined。 */
function recorder(pathName: string): unknown {
  return new Proxy(function () {}, {
    get: (_t, prop) => (prop === "then" ? undefined : recorder(`${pathName}.${String(prop)}`)),
    apply: () => {
      state.calls.push(pathName);
      return Promise.resolve(undefined);
    },
  });
}

vi.mock("@/lib/auth", () => ({ auth: async () => state.authResult }));
vi.mock("next/cache", () => ({
  revalidateTag: () => {
    state.calls.push("revalidateTag");
  },
  revalidatePath: () => {
    state.calls.push("revalidatePath");
  },
}));
vi.mock("@/lib/db", () => ({
  db: new Proxy(
    {},
    {
      get: (_t, model) => {
        if (model === "user") {
          return {
            findUnique: async () => {
              state.calls.push("user.findUnique");
              return state.userResult;
            },
          };
        }
        return recorder(String(model));
      },
    },
  ),
}));

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const HTTP_METHOD_SET = new Set(HTTP_METHODS);

function hasExportModifier(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  );
}

type Handler = { method: string; body: ts.Block | null };

/** 找出 export 的 HTTP 方法與函式本體（function 宣告，或 export const X = (async) () => {...}）。 */
function exportedHandlers(sf: ts.SourceFile): Handler[] {
  const found: Handler[] = [];
  for (const stmt of sf.statements) {
    if (!hasExportModifier(stmt)) continue;
    if (ts.isFunctionDeclaration(stmt) && stmt.name && HTTP_METHOD_SET.has(stmt.name.text)) {
      found.push({ method: stmt.name.text, body: stmt.body ?? null });
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !HTTP_METHOD_SET.has(decl.name.text)) continue;
        const init = decl.initializer;
        const fn = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) ? init : null;
        found.push({ method: decl.name.text, body: fn && ts.isBlock(fn.body) ? fn.body : null });
      }
    }
  }
  return found;
}

function parse(source: string): ts.SourceFile {
  return ts.createSourceFile("route.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

/**
 * 函式本體頂層語句必須依序是：
 *   const X = await requireResearchStaff(...);
 *   if (!X.ok) return X.response;
 * 註解不是語句；包在 if、try、區塊裡的守門不算頂層。
 */
function startsWithGuard(body: ts.Block | null, guard: GuardSpec): boolean {
  if (!body || body.statements.length < 2) return false;
  const [first, second] = body.statements;

  if (!ts.isVariableStatement(first)) return false;
  if (first.declarationList.declarations.length !== 1) return false;
  const decl = first.declarationList.declarations[0];
  if (!ts.isIdentifier(decl.name) || !decl.initializer) return false;
  const awaited = decl.initializer;
  if (!ts.isAwaitExpression(awaited)) return false;
  const call = awaited.expression;
  if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) return false;
  if (call.expression.text !== guard.fn) return false;
  const name = decl.name.text;

  if (!ts.isIfStatement(second) || second.elseStatement) return false;
  const cond = second.expression;
  if (!ts.isPrefixUnaryExpression(cond) || cond.operator !== ts.SyntaxKind.ExclamationToken) {
    return false;
  }
  const operand = cond.operand;
  if (
    !ts.isPropertyAccessExpression(operand) ||
    !ts.isIdentifier(operand.expression) ||
    operand.expression.text !== name ||
    operand.name.text !== "ok"
  ) {
    return false;
  }

  let thenStmt: ts.Statement = second.thenStatement;
  if (ts.isBlock(thenStmt) && thenStmt.statements.length === 1) thenStmt = thenStmt.statements[0];
  if (!ts.isReturnStatement(thenStmt) || !thenStmt.expression) return false;
  const ret = thenStmt.expression;
  return (
    ts.isPropertyAccessExpression(ret) &&
    ts.isIdentifier(ret.expression) &&
    ret.expression.text === name &&
    ret.name.text === "response"
  );
}

function importsGuard(sf: ts.SourceFile, guard: GuardSpec): boolean {
  return sf.statements.some(
    (stmt) =>
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      stmt.moduleSpecifier.text === guard.module &&
      !!stmt.importClause?.namedBindings &&
      ts.isNamedImports(stmt.importClause.namedBindings) &&
      stmt.importClause.namedBindings.elements.some((e) => (e.propertyName ?? e.name).text === guard.fn),
  );
}

type GuardSpec = { fn: string; module: string };
const STAFF_GUARD: GuardSpec = { fn: "requireResearchStaff", module: "@/lib/require-research-staff" };
const ADMIN_GUARD: GuardSpec = { fn: "requireAdmin", module: "@/lib/require-admin" };

/**
 * 只有管理員能呼叫的路由（相對於 app/api/research，用 / 分隔）：用 requireAdmin，研究助理呼叫要回 403。
 * 其他路由用 requireResearchStaff（管理員與研究助理都能用）。新增只給管理員的路由要加在這裡。
 */
const ADMIN_ONLY_ROUTES = new Set(["export/[kind]/route.ts"]);
const guardFor = (relPath: string): GuardSpec => (ADMIN_ONLY_ROUTES.has(relPath) ? ADMIN_GUARD : STAFF_GUARD);

/** 回傳這份原始碼的問題清單；空陣列代表通過。 */
function findGuardProblems(source: string, guard: GuardSpec = STAFF_GUARD): string[] {
  const sf = parse(source);
  const handlers = exportedHandlers(sf);
  const problems: string[] = [];
  if (handlers.length === 0) return problems;

  if (!importsGuard(sf, guard)) problems.push(`沒有從 ${guard.module} 匯入 ${guard.fn}`);
  for (const { method, body } of handlers) {
    if (!startsWithGuard(body, guard)) {
      problems.push(`${method} 的第一個語句不是 ${guard.fn} 加上 if (!ok) return`);
    }
  }
  return problems;
}

function listRouteFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return listRouteFiles(full);
    return name === "route.ts" ? [full] : [];
  });
}

describe("研究助理 API 守門：靜態檢查", () => {
  it("檢查器本身會抓到各種沒擋好的樣本（先對已知會錯的樣本試一次）", () => {
    const noGuardAtAll = `
      import { NextResponse } from "next/server";
      export async function GET() { return NextResponse.json([]); }
    `;
    expect(findGuardProblems(noGuardAtAll)).toEqual([
      "沒有從 @/lib/require-research-staff 匯入 requireResearchStaff",
      "GET 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    // 只給管理員的路由：改用研究助理守門（管理員與研究助理都放行）不算數，要用 requireAdmin
    const adminRouteWithStaffGuard = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function GET() {
        const guard = await requireResearchStaff();
        if (!guard.ok) return guard.response;
        return Response.json([]);
      }
    `;
    expect(findGuardProblems(adminRouteWithStaffGuard)).toEqual([]);
    expect(findGuardProblems(adminRouteWithStaffGuard, ADMIN_GUARD)).toEqual([
      "沒有從 @/lib/require-admin 匯入 requireAdmin",
      "GET 的第一個語句不是 requireAdmin 加上 if (!ok) return",
    ]);
    expect(guardFor("export/[kind]/route.ts")).toBe(ADMIN_GUARD);
    expect(guardFor("participants/[id]/route.ts")).toBe(STAFF_GUARD);

    const secondMethodUnguarded = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function GET() {
        const guard = await requireResearchStaff();
        if (!guard.ok) return guard.response;
        return Response.json([]);
      }
      export async function DELETE() { return Response.json({ ok: true }); }
    `;
    expect(findGuardProblems(secondMethodUnguarded)).toEqual([
      "DELETE 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const importedButNeverCalled = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export const POST = async () => Response.json({});
    `;
    expect(findGuardProblems(importedButNeverCalled)).toEqual([
      "POST 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const onlyInComment = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function PATCH() {
        // const guard = await requireResearchStaff(); if (!guard.ok) return guard.response;
        /* const guard = await requireResearchStaff();
           if (!guard.ok) return guard.response; */
        return Response.json({});
      }
    `;
    expect(findGuardProblems(onlyInComment)).toEqual([
      "PATCH 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const noIfReturn = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function DELETE() {
        const guard = await requireResearchStaff();
        return Response.json({ ok: true });
      }
    `;
    expect(findGuardProblems(noIfReturn)).toEqual([
      "DELETE 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const afterDbOperation = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function DELETE() {
        await db.lesson.delete({ where: { id: 1 } });
        const guard = await requireResearchStaff();
        if (!guard.ok) return guard.response;
        return Response.json({ ok: true });
      }
    `;
    expect(findGuardProblems(afterDbOperation)).toEqual([
      "DELETE 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const guardedInsideLaterBlock = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function DELETE(req: Request) {
        await db.lesson.delete({ where: { id: 1 } });
        if (req) {
          const guard = await requireResearchStaff();
          if (!guard.ok) return guard.response;
        }
        return Response.json({ ok: true });
      }
    `;
    expect(findGuardProblems(guardedInsideLaterBlock)).toEqual([
      "DELETE 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const guardWrappedInIf = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function DELETE(req: Request) {
        if (req.headers.get("content-type")) {
          const guard = await requireResearchStaff();
          if (!guard.ok) return guard.response;
        }
        await db.lesson.delete({ where: { id: 1 } });
        return Response.json({ ok: true });
      }
    `;
    expect(findGuardProblems(guardWrappedInIf)).toEqual([
      "DELETE 的第一個語句不是 requireResearchStaff 加上 if (!ok) return",
    ]);

    const guarded = `
      import { requireResearchStaff } from "@/lib/require-research-staff";
      export async function PATCH(_req: Request, { params }: { params: Promise<{ id: string }> }) {
        const guard = await requireResearchStaff({ anonymousStatus: 403 });
        if (!guard.ok) return guard.response;
        const { id } = await params;
        return Response.json({ id });
      }
    `;
    expect(findGuardProblems(guarded)).toEqual([]);
  });

  const adminDir = path.join(process.cwd(), "app", "api", "research");
  // form-import 不走 requireResearchStaff，改驗共用密鑰（測試在 form-import/route.test.ts）
  const files = listRouteFiles(adminDir).filter((f) => !f.split(path.sep).includes("form-import"));

  it("掃得到後台路由檔（掃描本身沒有空轉）", () => {
    expect(files.length).toBeGreaterThanOrEqual(3);
  });

  it.each(files.map((f) => [path.relative(adminDir, f).replace(/\\/g, "/"), f]))(
    "%s 的每個方法一開頭就先擋下非研究助理",
    (name, file) => {
      const source = readFileSync(file, "utf-8");
      expect(exportedHandlers(parse(source)).length).toBeGreaterThan(0);
      expect(findGuardProblems(source, guardFor(name))).toEqual([]);
    },
  );

  it("只給管理員的路由清單沒有寫錯：清單裡每一條都真的存在", () => {
    const rels = files.map((f) => path.relative(adminDir, f).replace(/\\/g, "/"));
    for (const route of ADMIN_ONLY_ROUTES) expect(rels, `${route} 不在路由檔裡`).toContain(route);
  });
});

describe("研究助理 API 守門：行為測試（沒權限的人碰不到資料庫）", () => {
  const routeLoaders = Object.entries(import.meta.glob("./**/route.ts"))
    .filter(([p]) => !p.includes("/form-import/"))
    .sort(([a], [b]) => a.localeCompare(b));

  beforeEach(() => {
    state.calls.length = 0;
    state.authResult = null;
    state.userResult = null;
  });

  it("掃得到後台路由檔（掃描本身沒有空轉），也掃得到只給管理員的路由（路徑格式對得上，才會加測研究助理）", () => {
    expect(routeLoaders.length).toBeGreaterThanOrEqual(3);
    const rels = routeLoaders.map(([p]) => p.replace(/^\.\//, ""));
    for (const route of ADMIN_ONLY_ROUTES) expect(rels).toContain(route);
  });

  const scenarios = [
    {
      name: "未登入",
      auth: null,
      user: null,
      allowedCalls: [] as string[],
    },
    {
      name: "已登入但不是研究助理也不是管理員",
      auth: { user: { id: "3" } },
      user: { id: 3, isAdmin: false, isResearchStaff: false },
      allowedCalls: ["user.findUnique"],
    },
    {
      name: "已登入但資料庫查不到這個使用者",
      auth: { user: { id: "3" } },
      user: null,
      allowedCalls: ["user.findUnique"],
    },
  ];
  /** 只給管理員的路由另外要擋研究助理：isResearchStaff 為真、isAdmin 為假。 */
  const staffOnlyScenario = {
    name: "已登入的研究助理（不是管理員）",
    auth: { user: { id: "3" } },
    user: { id: 3, isAdmin: false, isResearchStaff: true },
    allowedCalls: ["user.findUnique"],
  };

  it.each(routeLoaders)("%s 的每個方法都擋得住沒權限的人", async (routePath, load) => {
    const mod = (await load()) as Record<string, unknown>;
    const methods = HTTP_METHODS.filter((m) => typeof mod[m] === "function");
    expect(methods.length, `${routePath} 沒有匯出任何 HTTP 方法`).toBeGreaterThan(0);

    const noBody = (method: string) => method === "GET" || method === "HEAD" || method === "DELETE";
    // 請求變體：一般（帶 Content-Type 與 body）、最簡（沒有任何 header 也沒有 body）
    const requestVariants = [
      {
        name: "一般請求",
        make: (method: string) =>
          new Request("http://localhost/api/research/x", {
            method,
            headers: { "Content-Type": "application/json" },
            body: noBody(method) ? undefined : JSON.stringify({}),
          }),
      },
      {
        name: "沒有 header 也沒有 body",
        make: (method: string) => new Request("http://localhost/api/research/x", { method }),
      },
    ];

    for (const method of methods) {
      for (const variant of requestVariants) {
        const routeScenarios = ADMIN_ONLY_ROUTES.has(routePath.replace(/^\.\//, ""))
          ? [...scenarios, staffOnlyScenario]
          : scenarios;
        for (const scenario of routeScenarios) {
          state.calls.length = 0;
          state.authResult = scenario.auth;
          state.userResult = scenario.user;

          const handler = mod[method] as (req: Request, ctx: unknown) => Promise<Response>;
          const res = await handler(variant.make(method), { params: Promise.resolve({ id: "5", kind: "participants" }) });

          const label = `${routePath} ${method}（${scenario.name}、${variant.name}）`;
          expect([401, 403], `${label} 應回 401 或 403`).toContain(res.status);
          expect(state.calls, `${label} 除了查使用者，不能碰資料庫或快取`).toEqual(
            scenario.allowedCalls,
          );
        }
      }
    }
  });
});
