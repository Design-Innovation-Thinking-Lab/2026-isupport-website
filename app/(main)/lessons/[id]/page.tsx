import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { canListenToLesson, getFirstFreeLessonId } from "@/lib/lesson-access";
import LessonPlayer from "@/components/learning/LessonPlayer";
import QuizCard from "@/components/learning/QuizCard";
import ScrollProgress from "@/components/learning/ScrollProgress";
import CompleteLessonBtn from "@/components/learning/CompleteLessonBtn";
import { renderDescription } from "@/lib/render-lesson-description";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const lesson = await db.lesson.findUnique({
    where: { id: parseInt(id) },
    include: { module: true },
  });
  if (!lesson || !lesson.module.published) return {};
  return {
    title: lesson.title ?? "照顧指南",
    description: lesson.description ?? `TW iSupport 失智症照顧指南：${lesson.title}`,
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lessonId = parseInt(id);
  if (isNaN(lessonId)) notFound();

  const session = await auth();
  const userId = session?.user?.id ? parseInt(session.user.id) : null;

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: true,
      quizQuestions: { orderBy: { position: "asc" } },
    },
  });

  if (!lesson) notFound();

  // Lessons of unpublished modules are not reachable (checked before access control)
  if (!lesson.module.published) notFound();

  // Access control: only the globally first lesson is free without login
  const firstFreeLessonId = await getFirstFreeLessonId();
  if (!canListenToLesson(lessonId, firstFreeLessonId, !!userId)) redirect("/login");

  // Fetch user's progress for this lesson
  const progress = userId
    ? await db.learningProgress.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
      })
    : null;

  const resumeAt = progress?.lastPlaybackPosition ?? 0;
  const mins = Math.ceil((lesson.durationSeconds ?? 0) / 60);

  const statusLabel =
    progress?.status === "completed"
      ? { text: "已讀", color: "var(--color-success)", bg: "#d1fae5" }
      : progress?.status === "in_progress"
      ? { text: "未讀完", color: "var(--color-primary)", bg: "var(--color-primary-light)" }
      : null;

  return (
    <div className="container" style={{ maxWidth: "960px", position: "relative", zIndex: 10 }}>
      <ScrollProgress />

      {/* Breadcrumb */}
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link>
        <span className="sep">›</span>
        <Link href="/modules">照顧指南</Link>
        <span className="sep">›</span>
        <span style={{ color: "var(--color-text-muted)" }}>{lesson.module.title}</span>
        <span className="sep">›</span>
        <span className="cur">{lesson.title}</span>
      </nav>

      {/* Lesson header — contains play controls (client) */}
      <header className="lesson-head">
        <span className="lesson-kicker">
          {lesson.module.title}
          {statusLabel && ` · ${statusLabel.text}`}
        </span>

        <h1 className="lesson-title">{lesson.title}</h1>

        <div className="lesson-meta">
          <span>約 {mins} 分鐘</span>
          <span className="dot">·</span>
          <span>有聲書 + 文章</span>
        </div>

        <LessonPlayer
          lessonId={lessonId}
          title={lesson.title ?? ""}
          audioUrl={lesson.audioUrl ?? null}
          durationSeconds={lesson.durationSeconds ?? 0}
          resumeAt={resumeAt}
        />
      </header>

      {/* Description */}
      {lesson.description && (
        <section className="section" id="sec-intro">
          <div
            className="lesson-content article"
            // eslint-disable-next-line react/no-danger -- renderDescription sanitizes before postProcess
            dangerouslySetInnerHTML={{ __html: renderDescription(lesson.description) }}
          />
        </section>
      )}

      {/* Quiz */}
      {lesson.quizQuestions.length > 0 && (
        <section className="section" id="sec-quiz">
          <div className="section-label">隨堂小考</div>
          <h2 className="section-title">確認理解</h2>
          <QuizCard
            questions={lesson.quizQuestions}
            lessonId={lessonId}
            isLoggedIn={!!userId}
          />
        </section>
      )}

      {/* Bottom navigation */}
      <div
        className="lesson-bottom-nav"
        style={{ marginTop: "2.5rem", marginBottom: "6rem", paddingTop: "2rem", borderTop: "1px solid var(--color-border)", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}
      >
        <Link
          href="/modules"
          className="lesson-bottom-nav-btn lesson-bottom-nav-btn--outline"
          style={{ flex: 1, minWidth: "140px" }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          返回照顧指南
        </Link>

        <CompleteLessonBtn
          lessonId={lessonId}
          backUrl="/modules"
          hasQuiz={lesson.quizQuestions.length > 0}
        />
      </div>
    </div>
  );
}
