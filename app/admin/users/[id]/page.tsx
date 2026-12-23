import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { userDisplayName } from "@/lib/user-display-name";
import { AGE_BRACKETS, GENDERS, EDUCATION_LEVELS, OCCUPATIONS, labelFor } from "@/lib/research";
import { ConsentWithdrawalButton } from "./ConsentWithdrawalButton";
import { ResearchStaffToggle } from "./ResearchStaffToggle";

const LABELS: Record<string, Record<string, string>> = {
  userType: { medical_staff: "醫護人員", general_public: "一般民眾" },
  caregiverType: { family_caregiver: "家庭照顧者", non_caregiver: "無照顧對象" },
  careRelationship: { spouse: "配偶", parent: "父母", child: "子女", sibling: "兄弟姐妹", other: "其他" },
  careStage: { mild: "輕度", moderate: "中度", severe: "重度", unknown: "不確定" },
  experienceYears: { 0: "不到 1 年", 2: "1–3 年", 5: "3–7 年", 10: "7 年以上" },
};

function label(group: string, val: string | number | null | undefined) {
  if (val == null) return "—";
  return LABELS[group]?.[String(val)] ?? String(val);
}

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = parseInt(id);
  if (isNaN(userId)) notFound();

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      progress: {
        orderBy: { updatedAt: "desc" },
        include: { lesson: { include: { module: { select: { title: true } } } } },
      },
    },
  });
  if (!user) notFound();

  const displayName = userDisplayName(user);

  const completedCount = user.progress.filter((p) => p.status === "completed").length;

  return (
    <>
      <Link href="/admin/users" className="adm-back">
        ← 使用者列表
      </Link>

      <h1 className="adm-title">
        {displayName}
        {user.isAdmin && <span className="adm-pill adm-pill--warn adm-ml">管理員</span>}
      </h1>

      <div className="adm-grid-2">
        {/* Account info */}
        <section className="adm-panel" aria-labelledby="account-title">
          <h2 id="account-title" className="adm-h2">
            帳號資訊
          </h2>
          <dl className="adm-dl">
            <dt>ID</dt><dd>{user.id}</dd>
            <dt>Email</dt><dd>{user.emailAddress ?? "—"}</dd>
            <dt>手機</dt><dd>{user.phoneNumber ?? "—"}</dd>
            <dt>LINE 名稱</dt><dd>{user.lineDisplayName ?? "—"}</dd>
            <dt>LINE ID</dt><dd>{user.lineId ?? "—"}</dd>
            <dt>身份</dt><dd>{label("userType", user.userType)}</dd>
            <dt>照顧者類型</dt><dd>{label("caregiverType", user.caregiverType)}</dd>
            <dt>註冊時間</dt><dd>{user.createdAt.toLocaleDateString("zh-TW")}</dd>
          </dl>
        </section>

        {/* Profile */}
        <section className="adm-panel" aria-labelledby="profile-title">
          <h2 id="profile-title" className="adm-h2">
            人口學資料
          </h2>
          {user.profile ? (
            <dl className="adm-dl">
              <dt>年齡</dt><dd>{labelFor(AGE_BRACKETS, user.profile.ageBracket) ?? "—"}</dd>
              <dt>性別</dt><dd>{labelFor(GENDERS, user.profile.gender) ?? "—"}</dd>
              <dt>教育程度</dt><dd>{labelFor(EDUCATION_LEVELS, user.profile.educationLevel) ?? "—"}</dd>
              <dt>職業</dt><dd>{labelFor(OCCUPATIONS, user.profile.occupation) ?? "—"}</dd>
              <dt>縣市</dt><dd>{user.profile.city ?? "—"}</dd>
              <dt>照顧關係</dt><dd>{label("careRelationship", user.profile.careRelationship)}</dd>
              <dt>失智程度</dt><dd>{label("careStage", user.profile.careStage)}</dd>
              <dt>照顧年資</dt><dd>{label("experienceYears", user.profile.experienceYears)}</dd>
              <dt>職稱</dt><dd>{user.profile.role ?? "—"}</dd>
              <dt>單位</dt><dd>{user.profile.workplace ?? "—"}</dd>
            </dl>
          ) : (
            <p className="adm-muted">尚未填寫個人資料。</p>
          )}
          <div className="adm-setting">
            <div>
              <span className="adm-k">研究同意</span>
              <strong>
                {user.profile?.researchConsentGranted == null ? "未回應" : user.profile.researchConsentGranted ? "同意" : "婉拒"}
              </strong>
            </div>
            <ConsentWithdrawalButton
              userId={user.id}
              declined={user.profile?.researchConsentGranted === false}
            />
          </div>
          <div className="adm-setting">
            <div>
              <span className="adm-k">研究助理</span>
              <strong>{user.isResearchStaff ? "是（可進 /research）" : "否"}</strong>
            </div>
            <ResearchStaffToggle userId={user.id} isResearchStaff={user.isResearchStaff} />
          </div>
        </section>
      </div>

      {/* Learning progress */}
      <section className="adm-panel" aria-labelledby="progress-title">
        <h2 id="progress-title" className="adm-h2">
          學習進度 <span className="adm-muted">（{completedCount} / {user.progress.length} 已完成）</span>
        </h2>
        {user.progress.length === 0 ? (
          <p className="adm-muted">尚無學習紀錄。</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--mid">
              <thead>
                <tr>
                  {["課堂", "單元", "狀態", "最後更新"].map((h) => (
                    <th key={h} scope="col">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {user.progress.map((p) => (
                  <tr key={p.id}>
                    <td>{p.lesson.title ?? "—"}</td>
                    <td className="adm-muted">{p.lesson.module.title ?? "—"}</td>
                    <td>
                      <span className={`adm-pill ${p.status === "completed" ? "adm-pill--ok" : "adm-pill--warn"}`}>
                        {p.status === "completed" ? "已完成" : "學習中"}
                      </span>
                    </td>
                    <td className="adm-num">{p.updatedAt.toLocaleDateString("zh-TW")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
