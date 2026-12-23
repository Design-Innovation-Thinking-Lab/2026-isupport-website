import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  cacheCalls: [] as unknown[][],
}));

vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T, ...rest: unknown[]) => {
    mocks.cacheCalls.push(rest);
    return fn;
  },
}));

vi.mock("@/lib/db", () => ({
  db: { lesson: { findFirst: mocks.findFirst } },
}));

import { canListenToLesson, getFirstFreeLessonId } from "./lesson-access";

describe("canListenToLesson", () => {
  const FIRST = 10;

  it("1st lesson of 1st module, unauthenticated: allowed", () => {
    expect(canListenToLesson(10, FIRST, false)).toBe(true);
  });

  it("2nd lesson of 1st module, unauthenticated: not allowed", () => {
    expect(canListenToLesson(11, FIRST, false)).toBe(false);
  });

  it("1st lesson of 2nd module, unauthenticated: not allowed", () => {
    expect(canListenToLesson(20, FIRST, false)).toBe(false);
  });

  it("1st lesson of 1st module, authenticated: allowed", () => {
    expect(canListenToLesson(10, FIRST, true)).toBe(true);
  });

  it("1st lesson of 2nd module, authenticated: allowed", () => {
    expect(canListenToLesson(20, FIRST, true)).toBe(true);
  });

  it("no published lesson (null), unauthenticated: not allowed", () => {
    expect(canListenToLesson(10, null, false)).toBe(false);
  });

  it("no published lesson (null), authenticated: allowed", () => {
    expect(canListenToLesson(10, null, true)).toBe(true);
  });
});

describe("getFirstFreeLessonId", () => {
  beforeEach(() => {
    mocks.findFirst.mockReset();
  });

  it("returns the id of the first lesson of the first published module", async () => {
    mocks.findFirst.mockResolvedValue({ id: 42 });
    await expect(getFirstFreeLessonId()).resolves.toBe(42);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { module: { published: true } },
      orderBy: [{ module: { position: "asc" } }, { position: "asc" }],
      select: { id: true },
    });
  });

  it("returns null when there is no published lesson", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await expect(getFirstFreeLessonId()).resolves.toBeNull();
  });

  it("is cached under its own key with the learning-modules tag shared by the course list", () => {
    expect(mocks.cacheCalls).toEqual([
      [["first-free-lesson-id"], { revalidate: 3600, tags: ["learning-modules"] }],
    ]);
  });
});
