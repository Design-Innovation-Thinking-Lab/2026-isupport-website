import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const detail = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("@/lib/research/participants", () => ({ getParticipantDetail: async () => detail.value }));

const { default: ParticipantPage } = await import("./page");

const tp = (s: string) => new Date(`${s}+08:00`);

function makeDetail(over: Record<string, unknown> = {}) {
  return {
    row: {
      id: 7, studyId: "F07", fullName: "林等待", contactPhone: "0911000777", bound: true,
      boundAt: tp("2026-12-05T10:00:00"), status: "enrolled", completedLessons: 0, resourcePagesViewed: 0,
      lastActivityAt: null, activeDaysLast7: null, studyGroup: "waitlist", usageStartOn: "2027-01-05",
      usageStartKey: "2027-01-05", usageWaiting: true, usageJudged: false, earlyUseDays: 2,
      lastContactAt: null, nextContactAt: null, posttestOpenedAt: null, posttestDoneAt: null, note: null,
      formSubmittedAt: tp("2026-12-05T09:00:00"), importedAt: tp("2026-12-05T09:30:00"),
      ...over,
    },
    formData: null,
    contactLogs: [],
  };
}

const render = async () => renderToStaticMarkup(await ParticipantPage({ params: Promise.resolve({ id: "7" }) }));

/** 「目前狀況」清單：標題 → 內容 */
const summaryOf = (out: string, label: string) =>
  new RegExp(`<dt>${label}</dt><dd>([^<]*)</dd>`).exec(out)?.[1];

describe("/research/participants/[id] 詳細頁的組別與使用開始日", () => {
  it("等待組：顯示組別、使用開始日、等待中與提前使用天數；組別選單帶出目前設定", async () => {
    detail.value = makeDetail();
    const out = await render();
    expect(summaryOf(out, "組別")).toBe("等待組");
    expect(summaryOf(out, "使用開始日")).toBe("2027-01-05");
    expect(summaryOf(out, "近 7 天使用天數")).toBe("等待中，2027-01-05 開始");
    expect(summaryOf(out, "等待期提前使用")).toBe("2 天");
    expect(out).toContain("組別與使用開始日");
    expect(out).toMatch(/<option value="waitlist" selected="">等待組<\/option>/);
    expect(out).toContain('value="2027-01-05"');
  });

  it("介入組、已綁定、未滿 7 天：顯示綁定日當開始日，天數只寫「N 天」不加註解，沒有提前使用那列", async () => {
    detail.value = makeDetail({
      studyGroup: "intervention", usageStartOn: null, usageStartKey: "2026-12-05", usageWaiting: false,
      activeDaysLast7: 1, earlyUseDays: 0,
    });
    const out = await render();
    expect(summaryOf(out, "組別")).toBe("介入組");
    expect(summaryOf(out, "使用開始日")).toBe("2026-12-05");
    expect(summaryOf(out, "近 7 天使用天數")).toBe("1 天");
    expect(out).not.toContain("暫不判斷");
    expect(out).not.toContain("等待期提前使用");
  });

  it("未設定組別、未綁定：組別顯示未設定，使用開始日顯示尚未綁定", async () => {
    detail.value = makeDetail({
      studyGroup: null, usageStartOn: null, usageStartKey: null, usageWaiting: false, bound: false,
      boundAt: null, earlyUseDays: 0,
    });
    const out = await render();
    expect(summaryOf(out, "組別")).toBe("未設定");
    expect(summaryOf(out, "使用開始日")).toBe("—（未綁定）");
  });

  it("目前狀況的欄位名稱和名單頁一致：綁定、資源瀏覽、最後上線、上次電話", async () => {
    detail.value = makeDetail();
    const out = await render();
    expect(summaryOf(out, "綁定")).toContain("已綁定");
    expect(summaryOf(out, "資源瀏覽")).toBe("0");
    expect(summaryOf(out, "最後上線")).toBe("—");
    expect(summaryOf(out, "上次電話")).toBe("—");
    for (const old of ["帳號綁定", "照顧資源瀏覽數", "最後上線時間", "最近電話時間"]) {
      expect(out, old).not.toContain(`<dt>${old}</dt>`);
    }
  });

  it("不顯示「前測表單答案」整區：就算資料裡有表單答案，畫面也不列題目與答案", async () => {
    detail.value = { ...makeDetail(), formData: { 您的年齡: "65 歲以上", 照顧對象: ["父親", "母親"] } };
    const out = await render();
    expect(out).not.toContain("前測表單答案");
    expect(out).not.toContain("您的年齡");
    expect(out).not.toContain("65 歲以上");
    expect(out).not.toContain("父親");
    // 其他區塊照常
    expect(out).toContain("目前狀況");
    expect(out).toContain("電話紀錄（新到舊）");
  });

  it("找不到受測者走 404", async () => {
    detail.value = null;
    await expect(render()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
