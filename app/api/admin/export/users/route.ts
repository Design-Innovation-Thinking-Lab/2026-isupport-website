import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";
import { AGE_BRACKETS, GENDERS, EDUCATION_LEVELS, OCCUPATIONS, type DemographicOption } from "@/lib/research";

const CARE_STAGE: Record<string, string> = { mild: "輕度", moderate: "中度", severe: "重度", unknown: "不確定" };
const CARE_REL: Record<string, string> = { spouse: "配偶", parent: "父母", child: "子女", sibling: "兄弟姐妹", other: "其他" };
const USER_TYPE: Record<string, string> = { medical_staff: "醫護人員", general_public: "一般民眾" };
const CAREGIVER_TYPE: Record<string, string> = { family_caregiver: "家庭照顧者", non_caregiver: "無照顧對象" };
const EXP_YEARS: Record<string, string> = { 0: "不到1年", 2: "1-3年", 5: "3-7年", 10: "7年以上" };

const toLabelMap = (opts: readonly DemographicOption[]): Record<string, string> =>
  Object.fromEntries(opts.map((o) => [o.value, o.label]));
const AGE_BRACKET = toLabelMap(AGE_BRACKETS);
const GENDER = toLabelMap(GENDERS);
const EDUCATION = toLabelMap(EDUCATION_LEVELS);
const OCCUPATION = toLabelMap(OCCUPATIONS);
const CONSENT: Record<string, string> = { true: "同意", false: "婉拒" };

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const users = await db.user.findMany({
    where: {
      profile: { is: { researchConsentGranted: true } },
    },
    orderBy: { createdAt: "asc" },
    include: {
      profile: { select: { city: true, careRelationship: true, careStage: true, experienceYears: true, role: true, workplace: true, ageBracket: true, gender: true, educationLevel: true, occupation: true, researchConsentGranted: true } },
      _count: { select: { progress: { where: { status: "completed" } } } },
    },
  });

  const header = [
    "ID", "身份", "照顧者類型", "縣市", "照顧關係", "失智程度", "照顧年資",
    "職稱", "單位", "年齡", "性別", "教育程度", "職業", "研究同意",
    "完課數", "Email 已驗證", "註冊日期",
  ];

  const rows = users.map((u) => [
    u.id,
    USER_TYPE[u.userType ?? ""] ?? (u.userType ?? ""),
    CAREGIVER_TYPE[u.caregiverType ?? ""] ?? (u.caregiverType ?? ""),
    u.profile?.city ?? "",
    CARE_REL[u.profile?.careRelationship ?? ""] ?? (u.profile?.careRelationship ?? ""),
    CARE_STAGE[u.profile?.careStage ?? ""] ?? (u.profile?.careStage ?? ""),
    EXP_YEARS[String(u.profile?.experienceYears ?? "")] ?? (u.profile?.experienceYears ?? ""),
    u.profile?.role ?? "",
    u.profile?.workplace ?? "",
    AGE_BRACKET[u.profile?.ageBracket ?? ""] ?? (u.profile?.ageBracket ?? ""),
    GENDER[u.profile?.gender ?? ""] ?? (u.profile?.gender ?? ""),
    EDUCATION[u.profile?.educationLevel ?? ""] ?? (u.profile?.educationLevel ?? ""),
    OCCUPATION[u.profile?.occupation ?? ""] ?? (u.profile?.occupation ?? ""),
    u.profile?.researchConsentGranted == null ? "未回應" : CONSENT[String(u.profile.researchConsentGranted)],
    u._count.progress,
    u.emailVerifiedAt ? "是" : (u.emailAddress ? "否" : "N/A"),
    u.createdAt.toISOString().split("T")[0],
  ]);

  const escapeCsvValue = (v: unknown) => {
    const s = String(v);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const csv = [header, ...rows]
    .map((row) => row.map(escapeCsvValue).join(","))
    .join("\r\n");

  const bom = "﻿"; // UTF-8 BOM for Excel compatibility
  return new NextResponse(bom + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="isupport_users_${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}
