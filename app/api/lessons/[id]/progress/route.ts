import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const LEARNING_EVENT_KINDS = ["play", "pause", "resume", "complete"] as const;
type LearningEventKind = (typeof LEARNING_EVENT_KINDS)[number];

function isLearningEventKind(value: unknown): value is LearningEventKind {
  return LEARNING_EVENT_KINDS.includes(value as LearningEventKind);
}

// 前台實際用到的進度狀態：AudioPlayer 送 in_progress，CompleteLessonBtn 送 completed。
// 資料庫欄位是自由字串，所以在這裡擋掉其他值。
const PROGRESS_STATUSES = ["in_progress", "completed"] as const;
type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

function isProgressStatus(value: unknown): value is ProgressStatus {
  return PROGRESS_STATUSES.includes(value as ProgressStatus);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Access control: progress tracking requires auth for all lessons (lessonIndex < 1 rule)
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const lessonId = parseInt(id);
  const userId = parseInt(session.user.id);

  if (isNaN(lessonId)) {
    return NextResponse.json({ error: "Invalid lesson id" }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { position, status, eventKind } = raw as {
    position?: number;
    status?: unknown;
    eventKind?: unknown;
  };

  if (eventKind !== undefined && !isLearningEventKind(eventKind)) {
    return NextResponse.json({ error: "Invalid event kind" }, { status: 400 });
  }
  if (status !== undefined && !isProgressStatus(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  // 每一步都是條件式寫入，不先讀再寫：播放器送的「進行中」和按下「完成」同時到時，
  // 「已完成」不會被蓋回「進行中」，完成時間也只在第一次完成時寫入（研究匯出與已讀篇數看這個時間）。
  // 全部包在同一個交易：中途失敗就整批不寫，不會留下「有完成時間但仍是進行中」。
  const now = new Date();
  const key = { userId, lessonId };
  await db.$transaction(async (tx) => {
    await tx.learningProgress.upsert({
      where: { userId_lessonId: key },
      create: {
        userId,
        lessonId,
        lastPlaybackPosition: position ?? 0,
        status: status ?? "in_progress",
        completedAt: status === "completed" ? now : null,
      },
      update: typeof position === "number" ? { lastPlaybackPosition: position } : {},
    });
    if (status === "completed") {
      await tx.learningProgress.updateMany({ where: { ...key, completedAt: null }, data: { completedAt: now } });
      await tx.learningProgress.updateMany({
        where: { ...key, OR: [{ status: null }, { status: { not: "completed" } }] },
        data: { status: "completed" },
      });
    } else if (status === "in_progress") {
      // 已完成的不降回進行中
      await tx.learningProgress.updateMany({
        where: { ...key, OR: [{ status: null }, { status: { not: "completed" } }] },
        data: { status: "in_progress" },
      });
    }
  });

  if (eventKind) {
    try {
      await db.learningEvent.create({
        data: {
          userId,
          lessonId,
          kind: eventKind,
          playbackPosition: position ?? 0,
        },
      });
    } catch (error) {
      console.error("Failed to record learning event", {
        userId,
        lessonId,
        eventKind,
        error,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
