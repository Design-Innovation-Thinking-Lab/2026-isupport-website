import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { db } from "@/lib/db";
import {
  AGE_BRACKETS,
  EDUCATION_LEVELS,
  GENDERS,
  OCCUPATIONS,
  type DemographicOption,
} from "@/lib/research";

const CARE_STAGE: Record<string, string> = {
  mild: "輕度",
  moderate: "中度",
  severe: "重度",
  unknown: "不確定",
};
const CARE_REL: Record<string, string> = {
  spouse: "配偶",
  parent: "父母",
  child: "子女",
  sibling: "兄弟姐妹",
  other: "其他",
};
const USER_TYPE: Record<string, string> = {
  medical_staff: "醫護人員",
  general_public: "一般民眾",
};
const CAREGIVER_TYPE: Record<string, string> = {
  family_caregiver: "家庭照顧者",
  non_caregiver: "無照顧對象",
};
const EXP_YEARS: Record<string, string> = {
  0: "不到1年",
  2: "1-3年",
  5: "3-7年",
  10: "7年以上",
};
const CONSENT: Record<string, string> = { true: "同意", false: "婉拒" };

const toLabelMap = (options: readonly DemographicOption[]): Record<string, string> =>
  Object.fromEntries(options.map((option) => [option.value, option.label]));
const AGE_BRACKET = toLabelMap(AGE_BRACKETS);
const GENDER = toLabelMap(GENDERS);
const EDUCATION = toLabelMap(EDUCATION_LEVELS);
const OCCUPATION = toLabelMap(OCCUPATIONS);

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const users = await db.user.findMany({
      where: {
        profile: { is: { researchConsentGranted: true } },
      },
      orderBy: { createdAt: "asc" },
      include: {
        profile: {
          select: {
            city: true,
            careRelationship: true,
            careStage: true,
            experienceYears: true,
            role: true,
            workplace: true,
            ageBracket: true,
            gender: true,
            educationLevel: true,
            occupation: true,
            researchConsentGranted: true,
          },
        },
        progress: {
          include: {
            lesson: { include: { module: true } },
          },
        },
      },
    });

    const header = [
      "ID",
      "所屬單元",
      "課程名稱",
      "課程順序",
      "進度狀態",
      "最後播放位置",
      "完成時間",
      "身份",
      "照顧者類型",
      "縣市",
      "照顧關係",
      "失智程度",
      "照顧年資",
      "職稱",
      "單位",
      "年齡",
      "性別",
      "教育程度",
      "職業",
      "研究同意",
    ];
    const rows = users.flatMap((user) =>
      user.progress.map((progress) => [
        user.id,
        progress.lesson.module.title ?? "",
        progress.lesson.title ?? "",
        progress.lesson.position ?? "",
        progress.status ?? "",
        progress.lastPlaybackPosition ?? "",
        progress.completedAt?.toISOString() ?? "",
        USER_TYPE[user.userType ?? ""] ?? (user.userType ?? ""),
        CAREGIVER_TYPE[user.caregiverType ?? ""] ?? (user.caregiverType ?? ""),
        user.profile?.city ?? "",
        CARE_REL[user.profile?.careRelationship ?? ""] ??
          (user.profile?.careRelationship ?? ""),
        CARE_STAGE[user.profile?.careStage ?? ""] ?? (user.profile?.careStage ?? ""),
        EXP_YEARS[String(user.profile?.experienceYears ?? "")] ??
          (user.profile?.experienceYears ?? ""),
        user.profile?.role ?? "",
        user.profile?.workplace ?? "",
        AGE_BRACKET[user.profile?.ageBracket ?? ""] ?? (user.profile?.ageBracket ?? ""),
        GENDER[user.profile?.gender ?? ""] ?? (user.profile?.gender ?? ""),
        EDUCATION[user.profile?.educationLevel ?? ""] ??
          (user.profile?.educationLevel ?? ""),
        OCCUPATION[user.profile?.occupation ?? ""] ??
          (user.profile?.occupation ?? ""),
        user.profile?.researchConsentGranted == null
          ? "未回應"
          : CONSENT[String(user.profile.researchConsentGranted)],
      ]),
    );

    const escapeCsvValue = (value: unknown) => {
      const text = String(value);
      const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [header, ...rows]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\r\n");

    const bom = "\uFEFF";
    return new NextResponse(bom + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="isupport_learning_progress_${new Date().toISOString().split("T")[0]}.csv"`,
      },
    });
  } catch (error) {
    console.error("Failed to export learning progress:", error);
    return NextResponse.json(
      { error: "Failed to export learning progress" },
      { status: 500 },
    );
  }
}
