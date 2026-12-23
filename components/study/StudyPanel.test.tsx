import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StudyPanel, { formatPosition, posttestHref, type StudyPanelProps } from "./StudyPanel";

const TEMPLATE = "https://docs.google.com/forms/d/e/X/viewform?entry.1={studyId}";

function props(over: Partial<StudyPanelProps> = {}): StudyPanelProps {
  return {
    studyId: "F01",
    resume: null,
    completedLessons: 5,
    totalLessons: 29,
    resourcePagesViewed: 3,
    posttestOpened: false,
    posttestUrlTemplate: TEMPLATE,
    contactText: "研究助理 02-1234-5678",
    ...over,
  };
}

const html = (p: StudyPanelProps) => renderToStaticMarkup(<StudyPanel {...p} />);

describe("StudyPanel（會員頁受測者區塊）", () => {
  it("繼續聽顯示 03:12 並連到該課", () => {
    const out = html(props({ resume: { lessonId: 7, title: "照顧者的壓力", positionSeconds: 192 } }));
    expect(out).toMatch(/<a[^>]*href="\/lessons\/7"[^>]*>繼續聽〈照顧者的壓力〉：從 03:12 繼續<\/a>/);
  });

  it("沒有沒聽完的課就不顯示繼續聽", () => {
    expect(html(props())).not.toContain("繼續聽");
  });

  it("顯示已讀篇數與照顧資源頁數", () => {
    const out = html(props());
    expect(out).toContain("已讀 5 / 29 篇");
    expect(out).toContain("看過 3 個頁面");
  });

  it("後測未開啟時不出現後測", () => {
    const out = html(props());
    expect(out).not.toContain("後測");
  });

  it("後測開啟後連結只帶研究編號", () => {
    const out = html(props({ posttestOpened: true }));
    expect(out).toContain('href="https://docs.google.com/forms/d/e/X/viewform?entry.1=F01"');
    expect(out).toContain("填寫後測問卷");
  });

  it("後測已開但網址沒設定時請受測者聯絡研究團隊", () => {
    const out = html(props({ posttestOpened: true, posttestUrlTemplate: undefined }));
    expect(out).toContain("請聯絡研究團隊");
    expect(out).not.toContain("填寫後測問卷");
  });

  it("顯示研究團隊聯絡方式", () => {
    expect(html(props())).toContain("研究助理 02-1234-5678");
  });

  it("formatPosition 與 posttestHref", () => {
    expect(formatPosition(192)).toBe("03:12");
    expect(formatPosition(5)).toBe("00:05");
    expect(posttestHref(TEMPLATE, "F 01")).toBe("https://docs.google.com/forms/d/e/X/viewform?entry.1=F%2001");
    expect(posttestHref("https://example.com/form", "F01")).toBeNull();
    expect(posttestHref(undefined, "F01")).toBeNull();
  });
});
