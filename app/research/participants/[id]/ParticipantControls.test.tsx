/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const { ParticipantControls } = await import("./ParticipantControls");

type Props = Parameters<typeof ParticipantControls>[0];

describe("ParticipantControls 的組別與使用開始日", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    refresh.mockReset();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }) as Response));
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderControls(over: Partial<Props> = {}) {
    await act(async () => {
      root.render(
        <ParticipantControls
          participantId={7}
          studyId="F07"
          contactPhone={null}
          note={null}
          systemNote={null}
          status="enrolled"
          studyGroup={null}
          usageStartOn={null}
          defaultWaitlistStart="2027-01-05"
          bound
          posttestOpened={false}
          posttestDone={false}
          defaultContactedAt="2026-12-05T10:00"
          {...over}
        />,
      );
    });
  }

  const groupSelect = () => container.querySelector('select[name="studyGroup"]') as HTMLSelectElement;
  const startInput = () => container.querySelector('input[name="usageStartOn"]') as HTMLInputElement | null;

  async function choose(value: string) {
    await act(async () => {
      groupSelect().value = value;
      groupSelect().dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  async function typeStart(value: string) {
    const input = startInput()!;
    await act(async () => {
      // React 追蹤的是原生 value setter，直接 input.value = 不會觸發 onChange
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function saveGroup() {
    const form = groupSelect().closest("form") as HTMLFormElement;
    await act(async () => {
      form.requestSubmit();
    });
  }

  const lastBody = () => JSON.parse(vi.mocked(fetch).mock.calls.at(-1)![1]!.body as string);

  it("組別選單有未設定／介入組／等待組，沒設定時預設未設定，也沒有開始日欄位", async () => {
    await renderControls();
    expect([...groupSelect().options].map((o) => o.textContent)).toEqual(["未設定", "介入組", "等待組"]);
    expect(groupSelect().value).toBe("");
    expect(startInput()).toBeNull();
  });

  it("選等待組時，使用開始日自動填入收案日加一個月；助理可以手動改，儲存送出改過的日期", async () => {
    await renderControls();
    await choose("waitlist");
    expect(startInput()!.value).toBe("2027-01-05");

    await typeStart("2027-01-12");
    await saveGroup();
    expect(fetch).toHaveBeenCalledWith("/api/research/participants/7", expect.objectContaining({ method: "PATCH" }));
    expect(lastBody()).toEqual({ studyGroup: "waitlist", usageStartOn: "2027-01-12" });
    expect(container.textContent).toContain("已儲存");
    expect(container.textContent).not.toContain("已儲存組別與使用開始日");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("改回介入組：開始日欄位消失，只送組別（伺服器會清掉開始日）", async () => {
    await renderControls({ studyGroup: "waitlist", usageStartOn: "2027-01-20" });
    expect(groupSelect().value).toBe("waitlist");
    expect(startInput()!.value).toBe("2027-01-20");

    await choose("intervention");
    expect(startInput()).toBeNull();
    await saveGroup();
    expect(lastBody()).toEqual({ studyGroup: "intervention" });
  });

  it("改回未設定也只送組別", async () => {
    await renderControls({ studyGroup: "waitlist", usageStartOn: "2027-01-20" });
    await choose("");
    await saveGroup();
    expect(lastBody()).toEqual({ studyGroup: "" });
  });

  const buttonTexts = () => [...container.querySelectorAll("button")].map((b) => b.textContent);
  const sectionOf = (headingText: string) =>
    [...container.querySelectorAll("section")].find((s) => s.querySelector("h2")?.textContent === headingText)!;

  async function click(el: Element) {
    await act(async () => {
      (el as HTMLElement).click();
    });
  }

  it("按鈕只寫動詞：儲存、新增、開啟後測、解除綁定帳號；兩個「儲存」各在自己的區塊內，並指向區塊標題", async () => {
    await renderControls();
    expect(buttonTexts()).toEqual(["儲存", "儲存", "開啟後測", "解除綁定帳號", "新增"]);
    for (const [heading, titleId] of [
      ["聯絡電話、備註與狀態", "basics-title"],
      ["組別與使用開始日", "group-title"],
      ["新增電話紀錄", "contact-title"],
    ] as const) {
      const section = sectionOf(heading);
      expect(section.getAttribute("aria-labelledby")).toBe(titleId);
      const button = section.querySelector('button[type="submit"]')!;
      expect(button.getAttribute("aria-describedby")).toBe(titleId);
      expect(container.querySelector(`#${titleId}`)!.textContent).toBe(heading);
    }
  });

  it("儲存電話、備註與狀態成功時只顯示「已儲存」", async () => {
    await renderControls();
    await act(async () => {
      (sectionOf("聯絡電話、備註與狀態").querySelector("form") as HTMLFormElement).requestSubmit();
    });
    expect(container.querySelector('[role="status"]')!.textContent).toBe("已儲存");
  });

  it("新增電話紀錄成功時只顯示「已新增」；欄位名稱是「聯絡時間」「下次聯絡日」", async () => {
    await renderControls();
    const labels = [...sectionOf("新增電話紀錄").querySelectorAll("label")].map((l) => l.firstChild?.textContent?.trim());
    expect(labels).toEqual(["聯絡時間", "結果", "通話內容", "下次聯絡日"]);
    await act(async () => {
      (sectionOf("新增電話紀錄").querySelector("form") as HTMLFormElement).requestSubmit();
    });
    expect(container.querySelector('[role="status"]')!.textContent).toBe("已新增");
  });

  it("後測按鈕與訊息：開啟後測 → 已開啟後測；標記完成 → 已標記完成；取消完成 → 已取消完成", async () => {
    const status = () => container.querySelector('[role="status"]')!.textContent;
    const find = (text: string) => [...container.querySelectorAll("button")].find((b) => b.textContent === text)!;

    await renderControls();
    await click(find("開啟後測"));
    expect(status()).toBe("已開啟後測");

    await renderControls({ posttestOpened: true });
    await click(find("標記完成"));
    expect(status()).toBe("已標記完成");

    await renderControls({ posttestOpened: true, posttestDone: true });
    await click(find("取消完成"));
    expect(status()).toBe("已取消完成");
  });

  it("組別區塊沒有長篇說明，使用開始日欄位名稱只寫「使用開始日」", async () => {
    await renderControls({ studyGroup: "waitlist", usageStartOn: "2027-01-20" });
    expect(container.textContent).not.toContain("等待組是收案當天就綁定");
    expect(container.textContent).not.toContain("預設是收案日加一個月");
    const label = container.querySelector('input[name="usageStartOn"]')!.closest("label")!;
    expect(label.textContent?.trim()).toBe("使用開始日");
  });

  it("存電話、備註與狀態時，一併送出打開頁面時看到的備註，伺服器才能判斷別人有沒有改過", async () => {
    await renderControls({ note: "週三下午比較方便" });
    await act(async () => {
      (sectionOf("聯絡電話、備註與狀態").querySelector("form") as HTMLFormElement).requestSubmit();
    });
    expect(lastBody()).toEqual({ contactPhone: "", note: "週三下午比較方便", noteBase: "週三下午比較方便", status: "enrolled" });
  });

  it("別人剛改過這筆資料（伺服器回 409）：請助理重新整理，不假裝成功", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: "changed" }) } as Response);
    await renderControls();
    await act(async () => {
      (sectionOf("聯絡電話、備註與狀態").querySelector("form") as HTMLFormElement).requestSubmit();
    });
    expect(container.querySelector('[role="alert"]')!.textContent).toBe("儲存失敗：別人剛改過這筆資料，請重新整理頁面後再改");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("沒有系統標記時不顯示「系統標記」區塊", async () => {
    await renderControls();
    expect(container.textContent).not.toContain("系統標記");
    expect(buttonTexts()).not.toContain("清除標記");
  });

  it("有系統標記時另成一個區塊顯示（不在備註欄裡），按「清除標記」送出看到的內容，成功顯示「已清除標記」", async () => {
    const flag = "【編號重複】2026-12-20 10:00（台北時間）新送來：林小華，電話末 3 碼 111。未匯入，請聯絡研究者。";
    await renderControls({ systemNote: flag, note: "助理的備註" });
    const section = sectionOf("系統標記");
    expect(section.textContent).toContain(flag);
    expect((container.querySelector('textarea[name="note"]') as HTMLTextAreaElement).value).toBe("助理的備註");
    await click([...section.querySelectorAll("button")].find((b) => b.textContent === "清除標記")!);
    expect(lastBody()).toEqual({ clearSystemNote: true, systemNoteBase: flag });
    expect(container.querySelector('[role="status"]')!.textContent).toBe("已清除標記");
  });

  it("儲存失敗時顯示錯誤，不假裝成功", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 400, json: async () => ({ field: "usageStartOn" }) } as Response);
    await renderControls({ studyGroup: "waitlist", usageStartOn: "2027-01-20" });
    await saveGroup();
    expect(container.textContent).toContain("儲存失敗：「使用開始日」的內容不正確");
    expect(refresh).not.toHaveBeenCalled();
  });
});
