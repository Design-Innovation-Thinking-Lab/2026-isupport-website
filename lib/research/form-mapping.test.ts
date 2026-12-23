import { describe, expect, it } from "vitest";
import { normalizeStudyId, phoneDigits, pickAnswer } from "./form-mapping";

describe("form-mapping", () => {
  it("normalizeStudyId 去掉空白並轉大寫", () => {
    expect(normalizeStudyId(" f 01 ")).toBe("F01");
  });

  it("phoneDigits 只留數字", () => {
    expect(phoneDigits("0912-345-678")).toBe("0912345678");
    expect(phoneDigits("(02) 2737 6789")).toBe("0227376789");
    expect(phoneDigits(null)).toBe("");
  });

  it("pickAnswer 只比對完整標題，不會把「緊急聯絡人電話」當成「電話」", () => {
    expect(pickAnswer({ "緊急聯絡人電話": ["0911"] }, ["電話"])).toBeNull();
    expect(pickAnswer({ "電話": ["0922"] }, ["電話"])).toBe("0922");
  });

  it("pickAnswer 多選答案以逗號串接", () => {
    expect(pickAnswer({ "姓名": ["王", "小明"] }, ["姓名"])).toBe("王, 小明");
  });
});
