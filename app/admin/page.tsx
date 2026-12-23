import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "後台總覽" };

export default async function AdminDashboard() {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [totalUsers, newThisWeek, completedAny, totalLessons, recentProgress] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: weekAgo } } }),
    db.user.count({
      where: { progress: { some: { status: "completed" } } },
    }),
    db.lesson.count(),
    db.learningProgress.findMany({
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: {
        user: { select: { id: true, emailAddress: true, phoneNumber: true } },
        lesson: { select: { title: true } },
      },
    }),
  ]);

  const completionRate = totalUsers > 0 ? Math.round((completedAny / totalUsers) * 100) : 0;

  const statCards = [
    { label: "總用戶數", value: totalUsers },
    { label: "本週新增", value: newThisWeek },
    { label: "有完課紀錄", value: completedAny },
    { label: "整體完課率", value: `${completionRate}%` },
  ];

  return (
    <>
      <header className="adm-head">
        <h1 className="adm-title">總覽</h1>
      </header>

      <div className="adm-kpis">
        {statCards.map((s) => (
          <div key={s.label} className="adm-kpi">
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>

      <section className="adm-panel" aria-labelledby="recent-title">
        <div className="adm-panel-head">
          <h2 id="recent-title" className="adm-h2">
            最近學習活動
          </h2>
          <Link href="/admin/users" className="adm-btn adm-btn--ghost">
            查看全部使用者
          </Link>
        </div>
        {recentProgress.length === 0 ? (
          <p className="adm-muted">尚無學習紀錄。</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--mid">
              <thead>
                <tr>
                  <th scope="col">用戶</th>
                  <th scope="col">課堂</th>
                  <th scope="col">狀態</th>
                  <th scope="col">時間</th>
                </tr>
              </thead>
              <tbody>
                {recentProgress.map((p) => {
                  const userLabel = p.user.emailAddress
                    ? p.user.emailAddress.split("@")[0]
                    : (p.user.phoneNumber ?? `#${p.user.id}`);
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/admin/users/${p.user.id}`} className="adm-code">
                          {userLabel}
                        </Link>
                      </td>
                      <td>{p.lesson.title ?? "—"}</td>
                      <td>
                        <span className={`adm-pill ${p.status === "completed" ? "adm-pill--ok" : "adm-pill--warn"}`}>
                          {p.status === "completed" ? "已完成" : "學習中"}
                        </span>
                      </td>
                      <td className="adm-num">{p.updatedAt.toLocaleDateString("zh-TW")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
