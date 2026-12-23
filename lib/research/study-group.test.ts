import { describe, expect, it } from "vitest";
import { defaultWaitlistStart, studyGroupLabel } from "./study-group";
import { addCalendarMonths, dateColumnToKey, isDateKey } from "./time";

/** 台北時間的某天某時 → Date */
const tp = (s: string) => new Date(`${s}+08:00`);

describe("等待組使用開始日的預設值：收案日加一個曆月", () => {
  const imported = tp("2026-11-30T10:00:00");

  it("一般日期加一個月，收案日取前測表單送出的台北日期", () => {
    expect(defaultWaitlistStart({ formSubmittedAt: tp("2026-12-05T10:00:00"), importedAt: imported })).toBe("2027-01-05");
  });

  it("沒有表單送出時間就用匯入日", () => {
    expect(defaultWaitlistStart({ formSubmittedAt: null, importedAt: imported })).toBe("2026-12-30");
  });

  it("收案日用台北日期：UTC 12-31 16:30 已是台北 1/1，加一個月是 2/1", () => {
    expect(
      defaultWaitlistStart({ formSubmittedAt: new Date("2026-12-31T16:30:00Z"), importedAt: imported }),
    ).toBe("2027-02-01");
  });

  it("月底超出取該月最後一天：1/31 → 2/28，閏年 2/29，3/31 → 4/30，8/31 → 9/30", () => {
    expect(addCalendarMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addCalendarMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addCalendarMonths("2027-03-31", 1)).toBe("2027-04-30");
    expect(addCalendarMonths("2026-08-31", 1)).toBe("2026-09-30");
    expect(addCalendarMonths("2027-01-30", 1)).toBe("2027-02-28");
    expect(addCalendarMonths("2027-01-28", 1)).toBe("2027-02-28");
  });

  it("跨年：12/31 → 隔年 1/31，12/15 → 隔年 1/15", () => {
    expect(addCalendarMonths("2026-12-31", 1)).toBe("2027-01-31");
    expect(addCalendarMonths("2026-12-15", 1)).toBe("2027-01-15");
  });
});

describe("日期字串工具", () => {
  it("isDateKey 只接受真實存在的 YYYY-MM-DD", () => {
    expect(isDateKey("2026-12-05")).toBe(true);
    expect(isDateKey("2026-02-31")).toBe(false);
    expect(isDateKey("2026-2-5")).toBe(false);
    expect(isDateKey("2026-12-05T00:00")).toBe(false);
    expect(isDateKey(20261205)).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });

  it("資料庫 DATE 欄位（UTC 午夜）轉回同一個日期字串", () => {
    expect(dateColumnToKey(new Date("2027-01-05T00:00:00Z"))).toBe("2027-01-05");
  });

  it("組別顯示名稱：沒設定顯示「未設定」", () => {
    expect(studyGroupLabel("intervention")).toBe("介入組");
    expect(studyGroupLabel("waitlist")).toBe("等待組");
    expect(studyGroupLabel(null)).toBe("未設定");
  });
});
