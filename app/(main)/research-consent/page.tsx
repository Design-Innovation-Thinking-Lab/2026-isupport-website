import fs from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { renderMarkdownSafe } from "@/lib/sanitize-html";
import { RESEARCH_CONSENT_VERSION } from "@/lib/research";

export const metadata = {
  title: "研究參與與資料使用同意聲明",
};

// The statement still ships with authoring placeholders such as [你的校名/系所].
// A consent form carrying those is not valid to show real participants, so the
// page says so plainly until they are filled in.
const PLACEHOLDER_PATTERN = /\[你的[^\]]*\]/;

export default async function ResearchConsentPage() {
  const raw = await fs.readFile(
    path.join(process.cwd(), "content", "consent-statement.md"),
    "utf8"
  );

  // Drop the authoring TODO comments so drafting notes never reach readers.
  const source = raw.replace(/<!--[\s\S]*?-->/g, "").trim();
  const isDraft = PLACEHOLDER_PATTERN.test(source);

  const html = renderMarkdownSafe(source, { breaks: false });

  return (
    <div style={{ maxWidth: "760px", margin: "0 auto", padding: "0 1.25rem" }}>
      {isDraft && (
        <div
          role="status"
          style={{
            background: "#fef3c7",
            border: "1px solid #f59e0b",
            borderRadius: "10px",
            padding: "0.85rem 1rem",
            marginBottom: "1.75rem",
            fontSize: "0.9rem",
            lineHeight: 1.65,
            color: "#78350f",
          }}
        >
          <strong>草稿：尚未可用於正式收案。</strong>
          <br />
          本文件仍有未填寫的欄位（校名／系所、論文題目、聯絡方式）。請於正式招募受試者前補齊，
          並更新 <code>RESEARCH_CONSENT_VERSION</code>。填妥後本提示會自動消失。
        </div>
      )}

      <article
        style={{ fontSize: "1rem", lineHeight: 1.85, color: "var(--color-text-main, #1f2937)" }}
        // eslint-disable-next-line react/no-danger -- html comes from renderMarkdownSafe
        dangerouslySetInnerHTML={{ __html: html }}
      />

      <p
        style={{
          marginTop: "2.5rem",
          paddingTop: "1.25rem",
          borderTop: "1px solid var(--color-border)",
          fontSize: "0.85rem",
          color: "var(--color-text-muted)",
        }}
      >
        同意書版本：{RESEARCH_CONSENT_VERSION}
      </p>

      <p style={{ marginTop: "1.5rem" }}>
        <Link href="/" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
          ← 返回首頁
        </Link>
      </p>
    </div>
  );
}
