import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "使用者管理" };

const USER_TYPE_LABEL: Record<string, string> = {
  medical_staff: "醫護人員",
  general_public: "一般民眾",
};
const CAREGIVER_LABEL: Record<string, string> = {
  family_caregiver: "家庭照顧者",
  non_caregiver: "無照顧對象",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ userType?: string; caregiverType?: string }>;
}) {
  const params = await searchParams;
  const whereClause: Record<string, string> = {};
  if (params.userType) whereClause.userType = params.userType;
  if (params.caregiverType) whereClause.caregiverType = params.caregiverType;

  const users = await db.user.findMany({
    where: whereClause,
    orderBy: { createdAt: "desc" },
    include: {
      profile: { select: { city: true, careStage: true, careRelationship: true } },
      _count: { select: { progress: true } },
    },
  });

  const filterLink = (key: string, val: string) => {
    const p = new URLSearchParams(params as Record<string, string>);
    if (p.get(key) === val) p.delete(key); else p.set(key, val);
    return `/admin/users?${p.toString()}`;
  };

  const chip = (key: "userType" | "caregiverType", val: string, label: string) => (
    <Link href={filterLink(key, val)} aria-current={params[key] === val ? "true" : undefined} className="adm-filter">
      {label}
    </Link>
  );

  return (
    <>
      <header className="adm-head">
        <h1 className="adm-title">
          使用者管理 <small>（{users.length} 人）</small>
        </h1>
        <div className="adm-row">
          <a href="/api/admin/export/users" className="adm-btn">
            匯出使用者清單 CSV
          </a>
          <a href="/api/admin/export/learning-progress" className="adm-btn adm-btn--ghost">
            匯出學習進度明細 CSV
          </a>
        </div>
      </header>

      {/* Filters */}
      <div className="adm-filters" role="group" aria-label="篩選使用者">
        {chip("userType", "medical_staff", "醫護人員")}
        {chip("userType", "general_public", "一般民眾")}
        <span className="adm-filter-sep" aria-hidden="true" />
        {chip("caregiverType", "family_caregiver", "家庭照顧者")}
        {chip("caregiverType", "non_caregiver", "無照顧對象")}
        {(params.userType || params.caregiverType) && (
          <Link href="/admin/users" className="adm-filter adm-filter--clear">
            清除篩選
          </Link>
        )}
      </div>

      {/* Table */}
      <div className="adm-table-wrap">
        <table className="adm-table adm-table--mid">
          <thead>
            <tr>
              {["ID", "帳號", "LINE 名稱", "身份", "照顧者類型", "縣市", "學習數", "註冊日"].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const label = u.emailAddress ? u.emailAddress.split("@")[0] : (u.phoneNumber ?? `—`);
              return (
                <tr key={u.id}>
                  <td className="adm-num">{u.id}</td>
                  <td>
                    <Link href={`/admin/users/${u.id}`} className="adm-code">
                      {label}
                    </Link>
                    {u.isAdmin && <span className="adm-pill adm-pill--warn adm-ml">管理員</span>}
                  </td>
                  <td>{u.lineDisplayName ?? "—"}</td>
                  <td>{u.userType ? (USER_TYPE_LABEL[u.userType] ?? u.userType) : "—"}</td>
                  <td>{u.caregiverType ? (CAREGIVER_LABEL[u.caregiverType] ?? u.caregiverType) : "—"}</td>
                  <td>{u.profile?.city ?? "—"}</td>
                  <td className="adm-num">{u._count.progress}</td>
                  <td className="adm-num">{u.createdAt.toLocaleDateString("zh-TW")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {users.length === 0 && <p className="adm-empty">無符合條件的用戶。</p>}
      </div>
    </>
  );
}
