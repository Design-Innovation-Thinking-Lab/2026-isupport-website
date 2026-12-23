// 測試用：照「角色＋名稱」找元素（和 Playwright 的 getByRole 同一個想法，專案沒有裝 Testing Library）。
// 名稱的算法：aria-label 優先，其次 aria-labelledby，最後是可見文字（aria-hidden 的子孫不算，螢幕閱讀器專用文字要算）。
// 只用在 jsdom 測試裡。

const ROLE_SELECTOR: Record<string, string> = {
  link: "a[href]",
  button: "button, [role=button]",
  heading: "h1, h2, h3, h4, h5, h6, [role=heading]",
  region: "[role=region]",
  img: "img",
  navigation: "nav, [role=navigation]",
  group: "[role=group]",
};

function textOf(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (!(node instanceof Element)) return "";
  if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden") || node.hasAttribute("inert")) return "";
  if (node.tagName === "BR") return " ";
  return [...node.childNodes].map(textOf).join("");
}

export function accessibleName(el: Element): string {
  const label = el.getAttribute("aria-label");
  if (label) return label.trim();
  const by = el.getAttribute("aria-labelledby");
  if (by) {
    const names = by
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id))
      .filter((e): e is HTMLElement => !!e)
      .map((e) => textOf(e));
    if (names.length) return names.join(" ").replace(/\s+/g, " ").trim();
  }
  if (el.tagName === "IMG") return (el.getAttribute("alt") ?? "").trim();
  return textOf(el).replace(/\s+/g, " ").trim();
}

function matches(name: string, want: string | RegExp): boolean {
  return typeof want === "string" ? name === want : want.test(name);
}

export function queryAllByRole(root: ParentNode, role: keyof typeof ROLE_SELECTOR, name?: string | RegExp): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(ROLE_SELECTOR[role])].filter((el) => {
    if (el.closest("[hidden], [inert]") || el.closest('[aria-hidden="true"]')) return false;
    return name === undefined || matches(accessibleName(el), name);
  });
}

export function getByRole(root: ParentNode, role: keyof typeof ROLE_SELECTOR, name?: string | RegExp): HTMLElement {
  const found = queryAllByRole(root, role, name);
  if (found.length === 0) {
    const all = queryAllByRole(root, role).map(accessibleName);
    throw new Error(`找不到 ${role}「${String(name)}」。現有的 ${role}：${JSON.stringify(all.slice(0, 40))}`);
  }
  return found[0];
}
