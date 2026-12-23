import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isAllowedDemographicValue } from "@/lib/research";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userId = parseInt(session.user.id);
  const profile = await db.profile.findUnique({ where: { userId } });

  return NextResponse.json(profile ?? { tourDone: false });
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userId = parseInt(session.user.id);
  const body = await req.json();

  const { city, careRelationship, careStage, experienceYears, role, workplace, ageBracket, gender, educationLevel, occupation } = body;

  // 人口學欄位白名單校驗：非允許值一律拒絕，避免污染研究資料。
  for (const field of ["ageBracket", "gender", "educationLevel", "city", "occupation"] as const) {
    if (!isAllowedDemographicValue(field, body[field])) {
      return NextResponse.json({ error: `${field} 值不合法` }, { status: 400 });
    }
  }

  const profile = await db.profile.upsert({
    where: { userId },
    create: {
      userId,
      city: city ?? null,
      careRelationship: careRelationship ?? null,
      careStage: careStage ?? null,
      experienceYears: experienceYears ?? null,
      role: role ?? null,
      workplace: workplace ?? null,
      ageBracket: ageBracket ?? null,
      gender: gender ?? null,
      educationLevel: educationLevel ?? null,
      occupation: occupation ?? null,
    },
    update: {
      city: city ?? undefined,
      careRelationship: careRelationship ?? undefined,
      careStage: careStage ?? undefined,
      experienceYears: experienceYears ?? undefined,
      role: role ?? undefined,
      workplace: workplace ?? undefined,
      ageBracket: ageBracket ?? undefined,
      gender: gender ?? undefined,
      educationLevel: educationLevel ?? undefined,
      occupation: occupation ?? undefined,
    },
  });

  return NextResponse.json(profile);
}
