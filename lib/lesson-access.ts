import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

/**
 * 全站第一課：已發布主題中順序最前的主題，其順序最前的那一課。
 * 沒有任何已發布的課時回傳 null。
 * 與課程列表共用 `learning-modules` tag，後台改主題時一起失效。
 */
export const getFirstFreeLessonId = unstable_cache(
  async (): Promise<number | null> => {
    const lesson = await db.lesson.findFirst({
      where: { module: { published: true } },
      orderBy: [{ module: { position: "asc" } }, { position: "asc" }],
      select: { id: true },
    });
    return lesson?.id ?? null;
  },
  ["first-free-lesson-id"],
  { revalidate: 3600, tags: ["learning-modules"] }
);

/** 已登入一律可聽；未登入只有全站第一課可聽。 */
export function canListenToLesson(
  lessonId: number,
  firstFreeLessonId: number | null,
  isLoggedIn: boolean
): boolean {
  if (isLoggedIn) return true;
  return firstFreeLessonId !== null && lessonId === firstFreeLessonId;
}
