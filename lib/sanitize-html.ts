import DOMPurify from "isomorphic-dompurify";
import { marked } from "marked";

// Every piece of Markdown or HTML that reaches dangerouslySetInnerHTML goes
// through here. Lesson descriptions and quiz explanations come from the
// database and may contain inline HTML, so event handlers, script tags,
// iframes and javascript: URLs are stripped before the browser sees them.

export interface RenderMarkdownOptions {
  breaks?: boolean;
}

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html);
}

export function renderMarkdownSafe(src: string, options: RenderMarkdownOptions = {}): string {
  const html = marked.parse(src, {
    async: false,
    gfm: true,
    breaks: options.breaks ?? false,
  });
  return sanitizeHtml(html);
}
