import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { canListenToLesson, getFirstFreeLessonId } from "@/lib/lesson-access";
import CourseAccordion from "@/components/learning/CourseAccordion";

const getCachedModules = unstable_cache(
  () =>
    db.learningModule.findMany({
      where: { published: true },
      orderBy: { position: "asc" },
      include: { lessons: { orderBy: { position: "asc" } } },
    }),
  ["learning-modules"],
  { revalidate: 3600, tags: ["learning-modules"] }
);

export const metadata: Metadata = {
  title: "照顧指南",
  description:
    "TW iSupport 失智症照顧者線上有聲書，讓溫柔的聲音陪伴您的每一步。",
};

export default async function ModulesPage() {
  const session = await auth();
  const userId = session?.user?.id ? parseInt(session.user.id) : null;

  // Fetch modules (cached) and user progress (user-specific) in parallel
  const [modules, firstFreeLessonId, progresses] = await Promise.all([
    getCachedModules(),
    getFirstFreeLessonId(),
    userId ? db.learningProgress.findMany({ where: { userId } }) : Promise.resolve([]),
  ]);

  const progressMap = new Map(progresses.map((p) => [p.lessonId, p]));

  // Build modules data with progress info
  const modulesWithProgress = modules.map((mod) => {
    const lessons = mod.lessons.map((lesson) => {
      const prog = progressMap.get(lesson.id);

      // Shared decision: only the globally first lesson is free without login
      const canListen = canListenToLesson(lesson.id, firstFreeLessonId, !!userId);

      return {
        id: lesson.id,
        title: lesson.title,
        position: lesson.position,
        durationSeconds: lesson.durationSeconds,
        audioUrl: lesson.audioUrl,
        progressStatus: prog?.status ?? null,
        canListen,
      };
    });

    return {
      id: mod.id,
      title: mod.title,
      description: mod.description,
      lessons,
    };
  });

  // Find the in-progress lesson (most recent non-completed)
  const inProgressLesson = userId
    ? modulesWithProgress
        .flatMap((m) => m.lessons)
        .find((l) => l.progressStatus === "in_progress")
    : null;

  return (
    <div className="container" style={{ maxWidth: "1200px" }}>
      {/* Page header */}
      <header className="page-header" style={{ padding: "2.5rem 0 2rem" }}>
        <h1
          className="page-heading"
          style={{
            fontSize: "42.5px",
            fontWeight: 700,
            lineHeight: "63.75px",
            marginBottom: "0.75rem",
            color: "#29303D",
          }}
        >
          照顧指南
        </h1>
        <p
          className="page-subtitle"
          style={{
            fontSize: "19.55px",
            fontWeight: 400,
            color: "#5C6370",
            lineHeight: "33.24px",
          }}
        >
          讓溫柔的聲音，陪伴您的每一步。
          <br />
          我們精選了一系列有聲書，為照顧者提供最貼心的支援。
        </p>
      </header>

      {/* Resume card */}
      {inProgressLesson && (
      <div className="modules-stats-grid" style={{ marginBottom: "2rem" }}>
          <Link
            href={`/lessons/${inProgressLesson.id}`}
            className="modules-continue-card"
            style={{
              background: "var(--color-surface)",
              borderRadius: "12px",
              padding: "1.25rem 1.5rem",
              border: "1px solid var(--color-border)",
              textDecoration: "none",
              color: "inherit",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1.5rem" }}>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    display: "inline-block",
                    fontSize: "11.90px",
                    fontWeight: 500,
                    color: "#156BC1",
                    background: "var(--color-primary-light)",
                    padding: "0.25rem 0.65rem",
                    borderRadius: "999px",
                    marginBottom: "0.5rem",
                    lineHeight: "20.23px",
                  }}
                >
                  上次閱讀
                </div>
                <h3
                  style={{
                    fontSize: "18.70px",
                    fontWeight: 700,
                    marginBottom: "0.35rem",
                    lineHeight: "24.31px",
                    color: "#29303D",
                  }}
                >
                  {inProgressLesson.title}
                </h3>
                <div
                  style={{
                    fontSize: "13.60px",
                    fontWeight: 400,
                    color: "#5C6370",
                    lineHeight: "23.12px",
                  }}
                >
                  ⏱ 約 {Math.ceil((inProgressLesson.durationSeconds ?? 0) / 60)} 分鐘 ·
                  有聲書
                </div>
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.25rem",
                  padding: "0.5rem 1rem",
                  fontSize: "15.30px",
                  fontWeight: 500,
                  lineHeight: "26.01px",
                  backgroundColor: "var(--color-primary)",
                  color: "white",
                  borderRadius: "999px",
                  flexShrink: 0,
                }}
              >
                繼續閱讀 ›
              </div>
            </div>
          </Link>
      </div>
      )}

      {/* All modules */}
      <div style={{ marginBottom: "2rem" }}>
        <h2
          style={{
            fontSize: "25.50px",
            fontWeight: 700,
            lineHeight: "38.25px",
            marginBottom: "1.25rem",
            color: "#29303D",
          }}
        >
          所有主題
        </h2>
        <CourseAccordion modules={modulesWithProgress} isLoggedIn={!!userId} />
      </div>

      {/* Resources section */}
      <div
        style={{
          marginTop: "3rem",
          padding: "2rem",
          background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
          borderRadius: "12px",
          border: "1px solid #bae6fd",
          textAlign: "center",
        }}
      >
        <p style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>📚</p>
        <h2
          style={{
            fontSize: "1.2rem",
            fontWeight: 700,
            marginBottom: "0.5rem",
            color: "#0369a1",
          }}
        >
          照顧資源
        </h2>
        <p
          style={{
            color: "var(--color-text-muted)",
            fontSize: "0.95rem",
            marginBottom: "1.25rem",
            lineHeight: 1.6,
          }}
        >
          除了照顧指南，我們也精選了實用的外部照顧資源與連結，供延伸參考。
        </p>
        <Link
          href="/resources"
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "0.6rem 1.25rem",
            borderRadius: "999px",
            border: "1px solid #0369a1",
            color: "#0369a1",
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          瀏覽照顧資源 →
        </Link>
      </div>

      <div style={{ height: "3rem" }} />
    </div>
  );
}
