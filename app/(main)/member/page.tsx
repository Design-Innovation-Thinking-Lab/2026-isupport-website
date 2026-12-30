import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { countCompletedPublishedLessons, countPublishedLessons } from "@/lib/research/lessons";
import { userDisplayName } from "@/lib/user-display-name";
import { AGE_BRACKETS, GENDERS, EDUCATION_LEVELS, OCCUPATIONS, labelFor } from "@/lib/research";
import LogoutButton from "@/components/feedback/LogoutButton";
import { TwIcon } from "@/components/ui/TwIcon";
import { LINE_URL } from "@/components/layout/line";
import StudyPanel, { type StudyPanelProps } from "@/components/study/StudyPanel";

export const metadata: Metadata = { title: "會員專區" };

export default async function MemberPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const userId = parseInt(session.user.id);
  const user = await db.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!user) redirect("/login");

  // Learning progress
  const progresses = await db.learningProgress.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      lesson: {
        include: { module: { select: { id: true, title: true, position: true } } },
      },
    },
  });

  // 已綁定的研究受測者才有這塊（規格 study-enrollment）
  const participant = await db.participant.findUnique({ where: { userId } });
  let studyPanel: StudyPanelProps | null = null;
  if (participant) {
    const resumeProgress = progresses.find(
      (p) => (p.lastPlaybackPosition ?? 0) > 0 && p.status !== "completed",
    );
    const [totalLessons, completedLessons, resourceViews] = await Promise.all([
      // 分母只算已發布的課，和研究後台名單一致；分子用同一個條件
      countPublishedLessons(),
      countCompletedPublishedLessons(userId),
      db.pageView.findMany({
        where: { userId, path: { startsWith: "/resources" } },
        distinct: ["path"],
        select: { path: true },
      }),
    ]);
    studyPanel = {
      studyId: participant.studyId,
      resume: resumeProgress
        ? {
            lessonId: resumeProgress.lessonId,
            title: resumeProgress.lesson.title ?? "上次的篇章",
            positionSeconds: resumeProgress.lastPlaybackPosition ?? 0,
          }
        : null,
      completedLessons,
      totalLessons,
      resourcePagesViewed: resourceViews.length,
      posttestOpened: participant.posttestOpenedAt != null,
      posttestUrlTemplate: process.env.NEXT_PUBLIC_POSTTEST_FORM_URL,
      contactText: process.env.NEXT_PUBLIC_RESEARCH_CONTACT,
    };
  }

  const displayName = userDisplayName(user);

  const profile = user.profile;
  // 個人資料：有填的欄位才列，標籤與選項文字照原本
  const profileRows: Array<[string, string]> = profile
    ? ([
        profile.ageBracket && ["年齡", labelFor(AGE_BRACKETS, profile.ageBracket)],
        profile.gender && ["性別", labelFor(GENDERS, profile.gender)],
        profile.educationLevel && ["教育程度", labelFor(EDUCATION_LEVELS, profile.educationLevel)],
        profile.occupation && ["職業", labelFor(OCCUPATIONS, profile.occupation)],
        profile.city && ["縣市", profile.city],
        profile.careRelationship && [
          "照顧關係",
          ({ spouse: "配偶", parent: "父母", child: "子女", sibling: "兄弟姐妹", other: "其他" } as Record<string, string>)[profile.careRelationship] ?? profile.careRelationship,
        ],
        profile.careStage && [
          "失智程度",
          ({ mild: "輕度", moderate: "中度", severe: "重度", unknown: "不確定" } as Record<string, string>)[profile.careStage] ?? profile.careStage,
        ],
        profile.experienceYears != null && [
          "照顧年資",
          ({ 0: "不到 1 年", 2: "1–3 年", 5: "3–7 年", 10: "7 年以上" } as Record<number, string>)[profile.experienceYears] ?? `${profile.experienceYears} 年`,
        ],
        profile.role && ["職稱", profile.role],
        profile.workplace && ["單位", profile.workplace],
      ].filter(Boolean) as Array<[string, string]>)
    : [];

  return (
    <div className="tw-page tw-goal tw-member">
      {/* Header */}
      <header className="tw-ghero tw-memhead">
        <span className="tw-ico l" aria-hidden="true">
          <TwIcon name="users" />
        </span>
        <h1>
          {displayName}
          <span className="tw-mtype">一般民眾</span>
        </h1>
        <p>{user.emailAddress ?? user.phoneNumber ?? ""}</p>
      </header>

      <div className="tw-wrap tw-rbody">
        {studyPanel && <StudyPanel {...studyPanel} />}

        {/* 最近閱讀紀錄 */}
        <section className="tw-card" aria-labelledby="member-read-h">
          <div className="tw-mhd">
            <h2 id="member-read-h">最近閱讀紀錄</h2>
            <Link href="/modules" className="tw-mlnk">
              前往照顧指南 →
            </Link>
          </div>
          {progresses.length === 0 ? (
            <div className="tw-mempty">
              <span className="tw-gl" aria-hidden="true">
                <TwIcon name="check" />
              </span>
              <p>
                尚無閱讀紀錄。<Link href="/modules">前往照顧指南</Link>
              </p>
            </div>
          ) : (
            <ul className="tw-mlist">
              {progresses.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <div className="tw-mtx">
                    <Link href={`/lessons/${p.lessonId}`}>{p.lesson.title}</Link>
                    <span className="tw-mmod">{p.lesson.module.title}</span>
                  </div>
                  <span className={p.status === "completed" ? "tw-mst is-done" : "tw-mst"}>
                    {p.status === "completed" ? "✓ 已讀" : "未讀完"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 個人資料 */}
        <section className="tw-card" aria-labelledby="member-profile-h">
          <div className="tw-mhd">
            <h2 id="member-profile-h">個人資料</h2>
            <Link href="/onboarding" className="tw-mlnk">
              編輯 →
            </Link>
          </div>
          {profile ? (
            <dl className="tw-dl">
              {profileRows.map(([label, value]) => (
                <div key={label} className="tw-dlrow">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="care-muted">
              尚未填寫個人資料。<Link href="/onboarding">立即完善 →</Link>
            </p>
          )}
        </section>

        {/* 用 LINE 建立的帳號沒有密碼，可以在這裡加上信箱登入 */}
        {!user.passwordDigest && (
          <section className="tw-card" aria-labelledby="member-password-h">
            <div className="tw-mhd">
              <h2 id="member-password-h">信箱和密碼登入</h2>
              <Link href="/set-password" className="tw-mlnk">
                設定 →
              </Link>
            </div>
            <p>這個帳號還沒有密碼。設定後，也可以用電子信箱和密碼登入。</p>
          </section>
        )}

        {/* LINE 小幫手：會員專屬，所有登入者都看得到（含研究受測者） */}
        <section className="tw-card" aria-labelledby="member-line-h">
          <div className="tw-mhd">
            <h2 id="member-line-h">LINE 失智症小幫手</h2>
          </div>
          <p>小幫手由 AI 自動回覆，隨時可以詢問照顧上的問題，內容僅供參考，身體狀況與用藥請洽醫師或護理師。</p>
          <p>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="tw-mlnk">
              加入 LINE 小幫手 →
            </a>
          </p>
        </section>

        {/* Actions */}
        <div className="tw-mact">
          <Link href="/modules" className="tw-btn">
            繼續閱讀 →
          </Link>
          <LogoutButton
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
            className="tw-btn tw-btn-line"
          />
        </div>
      </div>
    </div>
  );
}
