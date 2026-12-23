import { describe, expect, it } from "vitest";
import { userDisplayName } from "./user-display-name";

describe("userDisplayName", () => {
  const base = { id: 9, lineDisplayName: null, emailAddress: null, phoneNumber: null };

  it("LINE 名稱優先於信箱與電話", () => {
    expect(
      userDisplayName({ ...base, lineDisplayName: "小美", emailAddress: "a@b.com", phoneNumber: "0912" })
    ).toBe("小美");
  });

  it("沒有 LINE 名稱時用信箱 @ 前段", () => {
    expect(userDisplayName({ ...base, emailAddress: "carer@example.com", phoneNumber: "0912" })).toBe("carer");
  });

  it("沒有信箱時用電話", () => {
    expect(userDisplayName({ ...base, phoneNumber: "0912345678" })).toBe("0912345678");
  });

  it("什麼都沒有時寫用戶加編號", () => {
    expect(userDisplayName(base)).toBe("用戶 9");
  });

  it("LINE 名稱只有空白時當作沒有", () => {
    expect(userDisplayName({ ...base, lineDisplayName: "   ", emailAddress: "carer@example.com" })).toBe("carer");
  });

  it("欄位缺漏（舊資料沒有 lineDisplayName）時也能運作", () => {
    expect(userDisplayName({ id: 3, emailAddress: "x@y.com" })).toBe("x");
  });
});
