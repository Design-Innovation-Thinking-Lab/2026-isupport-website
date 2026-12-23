import { renderMarkdownSafe } from "@/lib/sanitize-html";

const ICON_BOOKMARK = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"></path></svg>`;
const ICON_CHECK_CIRCLE = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><path d="m9 11 3 3L22 4"></path></svg>`;
const ICON_PAPERCLIP = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:0.25em;flex-shrink:0;"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>`;
const ICON_EXTERNAL = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-left:0.2em;flex-shrink:0;"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>`;

// Post-process sanitized HTML: transform blockquotes into styled asides.
// Runs after sanitizing, so it only inserts the constants above plus fragments
// that have already been cleaned. Sanitizing afterwards would strip the
// target, style and svg markup this step adds.
function postProcess(html: string): string {
  // 謹記 blockquote → .tip--key aside
  html = html.replace(
    /<blockquote>\s*<p><strong>謹記<\/strong>([\s\S]*?)<\/p>\s*<\/blockquote>/g,
    (_, rest) =>
      `<aside class="tip tip--key"><div class="tip-icon">${ICON_BOOKMARK}</div><div class="tip-body"><div class="tip-title">重點摘要</div><p style="margin:0;"><strong>謹記</strong>${rest}</p></div></aside>`
  );

  // 延伸資源 blockquote → .tip--action aside
  html = html.replace(
    /<blockquote>\s*<p>(📎\s*延伸資源：([\s\S]*?))<\/p>\s*<\/blockquote>/g,
    (_, _full, inner) => {
      // Upgrade <a> links: add target, rel, style, and external-link icon
      const upgradeLinks = (s: string) =>
        s.replace(
          /<a href="([^"]+)">([\s\S]*?)<\/a>/g,
          `<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);text-decoration:underline;text-underline-offset:2px;display:inline-flex;align-items:center;gap:0.15em;font-weight:500;">$2${ICON_EXTERNAL}</a>`
        );
      const body = upgradeLinks(inner.trim());
      return `<aside class="tip tip--action"><div class="tip-icon">${ICON_CHECK_CIRCLE}</div><div class="tip-body"><div class="tip-title">說明</div><p style="margin:0;">${ICON_PAPERCLIP} 延伸資源：${body}</p></div></aside>`;
    }
  );
  return html;
}

// Content from Rails is Markdown + inline HTML mixed. marked handles both.
// Strip bare `---` lines — section breaks are already implied by h3 headings.
export function renderDescription(raw: string): string {
  const lines = raw.split("\n").filter((line) => line.trim() !== "---");
  // Ensure blank line before markdown list/heading lines that follow HTML blocks;
  // marked skips markdown parsing when a list starts immediately after an HTML tag.
  const fixed: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const prev = fixed[fixed.length - 1] ?? "";
    const cur = lines[i];
    if (/^[-*+] |^\d+\. /.test(cur) && prev.trim() !== "" && !(/^[-*+] |^\d+\. /.test(prev))) {
      fixed.push("");
    }
    fixed.push(cur);
  }
  return postProcess(renderMarkdownSafe(fixed.join("\n"), { breaks: false }));
}
