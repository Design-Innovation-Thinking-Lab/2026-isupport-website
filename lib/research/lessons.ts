import { db } from "@/lib/db";

/**
 * 已讀篇數的分母：已發布單元裡的課堂。會員頁「我的研究參與」與研究後台名單共用這一份定義，
 * 兩邊的分母才一致（架構盤點 2026-12-08：會員頁原本把未發布的課也算進去，受測者到不了 100%）。
 */
export const PUBLISHED_LESSON_WHERE = { module: { published: true } } as const;

export function countPublishedLessons(): Promise<number> {
  return db.lesson.count({ where: PUBLISHED_LESSON_WHERE });
}

/** 已讀篇數的分子（會員頁）：這個帳號完成、而且屬於已發布單元的課。和分母同一個條件，不會出現「30 / 29 篇」。 */
export function countCompletedPublishedLessons(userId: number): Promise<number> {
  return db.learningProgress.count({ where: { userId, status: "completed", lesson: PUBLISHED_LESSON_WHERE } });
}
