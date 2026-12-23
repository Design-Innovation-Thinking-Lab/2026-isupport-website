import type { Metadata } from "next";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "數據分析" };

const CARE_STAGE_LABEL: Record<string, string> = {
  mild: "輕度", moderate: "中度", severe: "重度", unknown: "不確定",
};
const CARE_REL_LABEL: Record<string, string> = {
  spouse: "配偶", parent: "父母", child: "子女", sibling: "兄弟姐妹", other: "其他",
};
const USER_TYPE_LABEL: Record<string, string> = {
  medical_staff: "醫護人員", general_public: "一般民眾",
};

function BarChart({ data, max }: { data: { label: string; value: number }[]; max: number }) {
  return (
    <ul className="adm-bars">
      {data.map((d) => (
        <li key={d.label} className="adm-barrow">
          <span>{d.label}</span>
          <span className="adm-bar adm-bar--lg">
            <span style={{ width: max > 0 ? `${(d.value / max) * 100}%` : "0%" }} />
          </span>
          <strong>{d.value}</strong>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="adm-panel">
      <h2 className="adm-h2">{title}</h2>
      {children}
    </section>
  );
}

const NoData = () => <p className="adm-muted">尚無資料。</p>;

export default async function AdminAnalyticsPage() {
  const [lessonStats, userTypeStats, caregiverTypeStats, careStageStats, careRelStats, cityStats] = await Promise.all([
    // Completion count per lesson
    db.lesson.findMany({
      where: { module: { published: true } },
      orderBy: [{ module: { position: "asc" } }, { position: "asc" }],
      select: {
        id: true, title: true,
        _count: { select: { progress: { where: { status: "completed" } } } },
      },
      take: 20,
    }),

    // User type distribution
    db.user.groupBy({
      by: ["userType"],
      _count: { id: true },
    }),

    // Caregiver type distribution
    db.user.groupBy({
      by: ["caregiverType"],
      _count: { id: true },
      where: { caregiverType: { not: null } },
    }),

    // Care stage (from profiles)
    db.profile.groupBy({
      by: ["careStage"],
      _count: { id: true },
      where: { careStage: { not: null } },
    }),

    // Care relationship
    db.profile.groupBy({
      by: ["careRelationship"],
      _count: { id: true },
      where: { careRelationship: { not: null } },
    }),

    // City distribution (top 10)
    db.profile.groupBy({
      by: ["city"],
      _count: { id: true },
      where: { city: { not: null } },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
  ]);

  const lessonData = lessonStats.map((l) => ({ label: l.title ?? "—", value: l._count.progress }));
  const lessonMax = Math.max(...lessonData.map((d) => d.value), 1);

  const userTypeData = userTypeStats.map((g) => ({
    label: USER_TYPE_LABEL[g.userType ?? ""] ?? (g.userType ?? "未填"),
    value: g._count.id,
  }));

  const careStageData = careStageStats.map((g) => ({
    label: CARE_STAGE_LABEL[g.careStage ?? ""] ?? (g.careStage ?? "—"),
    value: g._count.id,
  }));

  const careRelData = careRelStats.map((g) => ({
    label: CARE_REL_LABEL[g.careRelationship ?? ""] ?? (g.careRelationship ?? "—"),
    value: g._count.id,
  }));

  const cityData = cityStats.map((g) => ({ label: g.city ?? "—", value: g._count.id }));
  const cityMax = Math.max(...cityData.map((d) => d.value), 1);

  return (
    <>
      <h1 className="adm-title">數據分析</h1>

      {/* Lesson completion */}
      <Section title="各課堂完課人數">
        {lessonData.length > 0 ? <BarChart data={lessonData} max={lessonMax} /> : <NoData />}
      </Section>

      <div className="adm-grid-2">
        {/* User type */}
        <Section title="用戶身份分佈">
          <BarChart data={userTypeData} max={Math.max(...userTypeData.map((d) => d.value), 1)} />
        </Section>

        {/* Care stage */}
        <Section title="失智程度分佈">
          {careStageData.length > 0 ? <BarChart data={careStageData} max={Math.max(...careStageData.map((d) => d.value), 1)} /> : <NoData />}
        </Section>

        {/* Care relationship */}
        <Section title="照顧者關係分佈">
          {careRelData.length > 0 ? <BarChart data={careRelData} max={Math.max(...careRelData.map((d) => d.value), 1)} /> : <NoData />}
        </Section>

        {/* City */}
        <Section title="縣市分佈（前 10）">
          {cityData.length > 0 ? <BarChart data={cityData} max={cityMax} /> : <NoData />}
        </Section>
      </div>
    </>
  );
}
