import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VerifyEmailPage from "./page";

// The default export wraps an async server component in Suspense. Resolve that
// inner component so the status content can be rendered to static markup.
async function renderStatus(status?: string) {
  const page = VerifyEmailPage({
    searchParams: Promise.resolve(status === undefined ? {} : { status }),
  }) as ReactElement<{ children: ReactElement<Record<string, unknown>> }>;
  const inner = page.props.children;
  const resolved = await (inner.type as (props: unknown) => Promise<ReactElement>)(inner.props);
  return renderToStaticMarkup(resolved);
}

describe("VerifyEmailPage", () => {
  it("tells a verified user they can sign in and links to /login without a resend form", async () => {
    const html = await renderStatus("verified");

    expect(html).toContain("您的電子信箱已完成驗證，現在可以登入了。");
    expect(html).toContain('href="/login"');
    expect(html).toContain("前往登入");
    expect(html).not.toContain("重寄驗證信");
  });

  it("shows the resend form and the 24-hour explanation for an expired link", async () => {
    const html = await renderStatus("expired");

    expect(html).toContain("此驗證連結已超過 24 小時效期，請在下面輸入信箱重寄一封。");
    expect(html).toContain("重寄驗證信");
    expect(html).not.toContain('href="/login"');
  });

  it("keeps the original text and adds the resend form for a used link", async () => {
    const html = await renderStatus("used");

    expect(html).toContain("此驗證連結先前已經被使用，若您的帳號尚未顯示為已驗證，請重新寄送驗證信。");
    expect(html).toContain("重寄驗證信");
  });

  it.each([["invalid"], ["unknown-status"], [undefined]])(
    "keeps the original text and adds the resend form for status %s",
    async (status) => {
      const html = await renderStatus(status);

      expect(html).toContain("找不到對應的驗證連結，請確認您點擊的是最新收到的信件。");
      expect(html).toContain("重寄驗證信");
    }
  );

  it("always keeps the link back to the home page", async () => {
    for (const status of ["verified", "expired", "used", "invalid"]) {
      expect(await renderStatus(status)).toContain('href="/"');
    }
  });
});
