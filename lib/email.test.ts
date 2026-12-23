import { describe, expect, it } from "vitest";
import { normalizeEmail } from "./email";

describe("normalizeEmail", () => {
  it.each([
    ["abc@gmail.com", "abc@gmail.com"],
    ["Abc@Gmail.COM", "abc@gmail.com"],
    ["  abc@gmail.com  ", "abc@gmail.com"],
    ["\tAbc@Gmail.com\n", "abc@gmail.com"],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizeEmail(input)).toBe(expected);
  });

  it("is idempotent", () => {
    const once = normalizeEmail("  Abc@Gmail.COM ");
    expect(normalizeEmail(once)).toBe(once);
  });
});
