/**
 * 畫面用字檢查：研究助理後台的按鈕文字要短（動詞就好，不寫整句）。
 * 規則（研究者 2026-12-03 定）：每個 <button> 與 type="submit" 元素的文字最多 6 個字，中文一字算一。
 * 用 TypeScript 語法樹掃 .tsx，不用正規表示式比對原始碼。
 *
 * - app/research：超過就讓測試失敗。
 * - app/admin：只列出超過的按鈕（console.info），不讓測試失敗，也不改 admin。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const MAX_BUTTON_CHARS = 6;

/** 一個按鈕：text 是所有可能內容中最長的一種；unknown 是無法靜態判斷、沒有計字數的運算式。 */
type ButtonCopy = { file: string; line: number; text: string; unknown: string[] };

/** 一段文字有幾個字：空白收掉，一個全形或半形字元算一（用 code point，不拆 emoji）。 */
const charCount = (text: string) => [...text.replace(/\s+/g, "")].length;

/** 屬性值是不是這個字串，例如 type="submit" 或 type={"submit"}。 */
function attrEquals(attrs: ts.JsxAttributes, name: string, expected: string): boolean {
  return attrs.properties.some((p) => {
    if (!ts.isJsxAttribute(p) || p.name.getText() !== name || !p.initializer) return false;
    if (ts.isStringLiteral(p.initializer)) return p.initializer.text === expected;
    if (ts.isJsxExpression(p.initializer) && p.initializer.expression) {
      const e = p.initializer.expression;
      return (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) && e.text === expected;
    }
    return false;
  });
}

/** 一個子節點可能顯示的一種內容；unknown 是無法靜態判斷的運算式原始碼，不計字數。 */
type Variant = { text: string; unknown: string[] };

const EMPTY: Variant = { text: "", unknown: [] };

/**
 * 運算式可能顯示的所有內容：
 * - 字串：一種；三元運算子：兩邊各一種；`a && "x"`：沒顯示與 "x" 兩種；`a || "x"`、`a ?? "x"`：兩邊各一種。
 * - null、undefined、true、false：不顯示，一種空內容。
 * - 變數、函式呼叫等無法靜態判斷的運算式：記為未知，不計字數。
 */
function variantsOf(expr: ts.Expression, sf: ts.SourceFile): Variant[] {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return [{ text: expr.text, unknown: [] }];
  if (ts.isParenthesizedExpression(expr)) return variantsOf(expr.expression, sf);
  if (ts.isConditionalExpression(expr)) return [...variantsOf(expr.whenTrue, sf), ...variantsOf(expr.whenFalse, sf)];
  if (expr.kind === ts.SyntaxKind.NullKeyword || expr.kind === ts.SyntaxKind.TrueKeyword || expr.kind === ts.SyntaxKind.FalseKeyword) return [EMPTY];
  if (ts.isIdentifier(expr) && expr.text === "undefined") return [EMPTY];
  if (ts.isBinaryExpression(expr)) {
    const op = expr.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return [EMPTY, ...variantsOf(expr.right, sf)];
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      return [...variantsOf(expr.left, sf), ...variantsOf(expr.right, sf)];
    }
  }
  return [{ text: "", unknown: [expr.getText(sf)] }];
}

/**
 * 元素直接子節點（不含巢狀元素裡的字）可能組成的所有文字，取字數最長的那一種。
 * 固定文字只有一種內容；每個條件運算式依上面的規則各有幾種內容，所有子節點的內容兩兩組合後再算字數。
 * 回傳最長組合的文字，以及所有無法判斷的運算式。
 */
function longestText(children: ts.NodeArray<ts.JsxChild>, sf: ts.SourceFile): Variant {
  let combos: Variant[] = [EMPTY];
  const unknown = new Set<string>();
  for (const child of children) {
    let options: Variant[] | null = null;
    if (ts.isJsxText(child)) {
      const t = child.text.replace(/\s+/g, " ").trim();
      if (t) options = [{ text: t, unknown: [] }];
    } else if (ts.isJsxExpression(child) && child.expression) {
      options = variantsOf(child.expression, sf);
    }
    if (!options) continue;
    for (const o of options) o.unknown.forEach((u) => unknown.add(u));
    combos = combos.flatMap((c) => options.map((o) => ({ text: c.text + o.text, unknown: [] })));
  }
  const longest = combos.reduce((a, b) => (charCount(b.text) > charCount(a.text) ? b : a), EMPTY);
  return { text: longest.text, unknown: [...unknown] };
}

/** 找出 source 裡所有按鈕（<button> 或 type="submit" 的元素）的文字。 */
function collectButtons(source: string, file: string): ButtonCopy[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: ButtonCopy[] = [];
  const lineOf = (node: ts.Node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

  function visit(node: ts.Node) {
    if (ts.isJsxElement(node)) {
      const open = node.openingElement;
      if (open.tagName.getText(sf) === "button" || attrEquals(open.attributes, "type", "submit")) {
        const { text, unknown } = longestText(node.children, sf);
        if (text || unknown.length) found.push({ file, line: lineOf(node), text, unknown });
      }
    } else if (ts.isJsxSelfClosingElement(node)) {
      // <input type="submit" value="…" /> 的字在 value 屬性
      if (attrEquals(node.attributes, "type", "submit")) {
        for (const p of node.attributes.properties) {
          if (ts.isJsxAttribute(p) && p.name.getText(sf) === "value" && p.initializer && ts.isStringLiteral(p.initializer)) {
            found.push({ file, line: lineOf(node), text: p.initializer.text, unknown: [] });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return found;
}

const tooLong = (buttons: ButtonCopy[]) => buttons.filter((b) => charCount(b.text) > MAX_BUTTON_CHARS);

/** 資料夾底下的 .tsx（不含測試檔），回傳相對於專案根目錄、用 / 分隔的路徑。 */
const ROOT = path.resolve(import.meta.dirname, "../..");

function tsxFiles(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx") && !/\.test\.tsx$/.test(f))
    .map((f) => `${dir}/${f.split(path.sep).join("/")}`)
    .sort();
}

function scan(dir: string): ButtonCopy[] {
  return tsxFiles(dir).flatMap((f) => collectButtons(readFileSync(path.join(ROOT, f), "utf8"), f));
}

const describeLong = (list: ButtonCopy[]) => list.map((b) => `${b.file}:${b.line}「${b.text}」(${charCount(b.text)} 字)`).join("\n");

/** 有無法靜態判斷的運算式的按鈕：沒計字數，列出來讓人看。 */
const describeUnknown = (list: ButtonCopy[]) =>
  list
    .filter((b) => b.unknown.length > 0)
    .map((b) => `${b.file}:${b.line} 未計字數的運算式：${b.unknown.join("、")}`)
    .join("\n");

describe("按鈕用字規則：最多 6 個字", () => {
  it("研究助理後台（app/research）每個按鈕都在 6 字以內", () => {
    const all = scan("app/research");
    const long = tooLong(all);
    const unknown = describeUnknown(all);
    expect(long, `超過 ${MAX_BUTTON_CHARS} 字的按鈕：\n${describeLong(long)}${unknown ? `\n${unknown}` : ""}`).toEqual([]);
    if (unknown) console.info(unknown);
  });

  it("檢查器自己有效：真的掃得到 app/research 的按鈕（包含兩個「儲存」「新增」「開啟後測」「解除綁定帳號」）", () => {
    const texts = scan("app/research").map((b) => b.text);
    expect(texts.length).toBeGreaterThanOrEqual(8);
    expect(texts.filter((t) => t === "儲存")).toHaveLength(2);
    for (const t of ["新增", "開啟後測", "標記完成", "取消完成", "解除綁定帳號"]) expect(texts).toContain(t);
  });

  it("檢查器分得出長短：7 字抓、6 字放；type=submit 的其他元素、三元運算子兩邊的字、{\"字串\"} 都會算", () => {
    const sample = [
      "export const A = () => <>",
      '  <button>儲存全部資料到系統</button>',
      "  <button>解除綁定帳號</button>",
      '  <Foo type="submit">新增這筆電話紀錄</Foo>',
      '  <button>{ok ? "標記後測已完成" : "取消"}</button>',
      '  <button>{"開啟後測，讓受測者看到連結"}</button>',
      "  <button>",
      "    <span>這段在巢狀元素裡不算直接文字</span>",
      "    送出",
      "  </button>",
      '  <input type="submit" value="儲存電話備註與狀態" />',
      "  <a>下載受測者名單（含進度），這是連結不是按鈕</a>",
      "</>;",
    ].join("\n");
    const found = collectButtons(sample, "sample.tsx");
    expect(found.map((b) => b.text)).toEqual([
      "儲存全部資料到系統",
      "解除綁定帳號",
      "新增這筆電話紀錄",
      "標記後測已完成",
      "開啟後測，讓受測者看到連結",
      "送出",
      "儲存電話備註與狀態",
    ]);
    expect(tooLong(found).map((b) => b.text)).toEqual([
      "儲存全部資料到系統",
      "新增這筆電話紀錄",
      "標記後測已完成",
      "開啟後測，讓受測者看到連結",
      "儲存電話備註與狀態",
    ]);
    expect(found[0]).toMatchObject({ file: "sample.tsx", line: 2 });
  });

  it("條件運算式拆開算會漏掉：固定文字加 && 的字合起來超過 6 字要抓；三元運算子只取較長那一邊", () => {
    const check = (jsx: string) => {
      const [button] = collectButtons(`export const A = () => ${jsx};`, "sample.tsx");
      return { text: button.text, long: tooLong([button]).length === 1, unknown: button.unknown };
    };
    // 儲存 + 全部資料庫 = 7 字，條件成立時畫面上就是這 7 字
    expect(check('<button>儲存{x && "全部資料庫"}</button>')).toMatchObject({ text: "儲存全部資料庫", long: true });
    // 儲存 + 全部資料 = 剛好 6 字，放行
    expect(check('<button>儲存{x && "全部資料"}</button>')).toMatchObject({ text: "儲存全部資料", long: false });
    // 三元運算子兩邊各自 2 字，不會接在一起
    expect(check('<button>{x ? "儲存" : "新增"}</button>')).toMatchObject({ long: false });
    // 固定文字加三元運算子：取較長那一邊組合
    expect(check('<button>儲存{x ? "全部資料庫" : "檔案"}</button>')).toMatchObject({ text: "儲存全部資料庫", long: true });
    // 兩個條件的組合：2 + 3 + 3 = 8 字
    expect(check('<button>儲存{a && "全部資"}{b && "料庫們"}</button>')).toMatchObject({ long: true });
    // 空值不算字
    expect(check('<button>儲存{x ? null : undefined}</button>')).toMatchObject({ text: "儲存", long: false });
  });

  it("無法靜態判斷的運算式不計字數，但會記下來列在訊息裡", () => {
    const [button] = collectButtons('export const A = () => <button>儲存{label}{getName(1)}</button>;', "sample.tsx");
    expect(button.text).toBe("儲存");
    expect(button.unknown).toEqual(["label", "getName(1)"]);
    expect(describeUnknown([button])).toContain("sample.tsx:1 未計字數的運算式：label、getName(1)");
    expect(tooLong([button])).toEqual([]);
  });
});

describe("後台（app/admin）按鈕用字：只列出，不擋", () => {
  it("列出超過 6 字的按鈕，供之後決定要不要改", () => {
    const all = scan("app/admin");
    const long = tooLong(all);
    console.info(`app/admin 掃到 ${all.length} 個按鈕文字，超過 ${MAX_BUTTON_CHARS} 字的有 ${long.length} 個${long.length ? `：\n${describeLong(long)}` : ""}`);
    const unknown = describeUnknown(all);
    if (unknown) console.info(unknown);
    // 只確認掃描有掃到東西（零筆可能是檢查器壞了），不對長度下斷言
    expect(all.length).toBeGreaterThan(0);
  });
});
