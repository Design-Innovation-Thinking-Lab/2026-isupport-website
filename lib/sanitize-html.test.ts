import { describe, expect, it } from "vitest";
import { renderDescription } from "./render-lesson-description";
import { renderMarkdownSafe, sanitizeHtml } from "./sanitize-html";

describe("renderMarkdownSafe blocks script injection", () => {
  it("strips onerror handlers from inline img tags", () => {
    expect(renderMarkdownSafe("<img src=x onerror=alert(1)>")).not.toContain("onerror");
  });

  it("removes script tags", () => {
    expect(renderMarkdownSafe("<script>alert(1)</script>")).not.toContain("<script");
  });

  it("drops javascript: URLs from markdown links", () => {
    expect(renderMarkdownSafe("[x](javascript:alert(1))")).not.toContain("javascript:");
  });

  it("drops javascript: URLs from inline anchor tags", () => {
    expect(renderMarkdownSafe('<a href="javascript:alert(1)">x</a>')).not.toContain("javascript:");
  });

  it("removes iframes", () => {
    expect(renderMarkdownSafe('<iframe src="https://example.com"></iframe>')).not.toContain("<iframe");
  });

  it("strips onclick handlers", () => {
    expect(renderMarkdownSafe('<div onclick="x()">t</div>')).not.toContain("onclick");
  });
});

describe("renderMarkdownSafe keeps ordinary formatting", () => {
  it("keeps bold, italic, lists, headings and https links", () => {
    const html = renderMarkdownSafe(
      [
        "## 標題",
        "",
        "**粗體** 與 *斜體*",
        "",
        "- 項目一",
        "- 項目二",
        "",
        "1. 第一步",
        "2. 第二步",
        "",
        "[連結](https://example.com)",
      ].join("\n")
    );
    expect(html).toContain("<strong>");
    expect(html).toContain("<em>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<ol>");
    expect(html).toContain("<h2");
    expect(html).toContain('<a href="https://example.com"');
  });
});

describe("renderDescription keeps the lesson callout layout after sanitizing", () => {
  it("turns 謹記 and 延伸資源 blockquotes into styled asides with external links", () => {
    const html = renderDescription(
      ["> **謹記**內容", "", "> 📎 延伸資源：[x](https://example.com)"].join("\n")
    );
    expect(html).toContain("tip--key");
    expect(html).toContain("tip--action");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('href="https://example.com"');
  });

  it("drops javascript: URLs inside the 延伸資源 callout", () => {
    const html = renderDescription('> 📎 延伸資源：<a href="javascript:alert(1)">x</a>');
    expect(html).not.toContain("javascript:");
  });
});

describe("sanitizeHtml", () => {
  it("cleans HTML that is already rendered", () => {
    const html = sanitizeHtml('<p onclick="x()">ok</p><script>alert(1)</script>');
    expect(html).toContain("<p>ok</p>");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("<script");
  });
});
